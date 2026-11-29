"""Summarise authorised local CSV exports. See _planning/MEASUREMENT.md."""

import argparse
import csv
import json
import math
import re
import sys
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree


ROOT = Path(__file__).resolve().parents[1]
CHANNELS = {"organic_search", "paid_search", "direct", "referral", "other", "unknown"}
OUTCOME_FIELDS = (
    "saved_enquiries", "qualified_enquiries", "qualified_businesses",
    "first_paying_businesses", "cleared_first_payments_pence",
)


def normalise_header(value):
    return value.strip().lower().replace(" ", "_")


def rows(path, required):
    with path.open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream, strict=True)
        headers = [normalise_header(field) for field in reader.fieldnames or []]
        if len(set(headers)) != len(headers) or not required.issubset(headers):
            raise ValueError("Missing required CSV headings or duplicate headings. See MEASUREMENT.md.")
        reader.fieldnames = headers
        for row in reader:
            if None in row or None in row.values():
                raise ValueError(f"CSV row {reader.line_num} has the wrong number of fields.")
            yield reader.line_num, row


def iso_day(value, number):
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", value or ""):
        try:
            return date.fromisoformat(value)
        except ValueError:
            pass
    raise ValueError(f"CSV row {number} needs a calendar date in YYYY-MM-DD format.")


def start_of_week(day):
    return (day - timedelta(days=day.weekday())).isoformat()


def count(value, number):
    value = value.strip()
    if not re.fullmatch(r"[0-9]+", value):
        raise ValueError(f"CSV row {number} needs a non-negative whole number.")
    return int(value)


def page_group(raw, published):
    if not raw.strip():
        return "unknown"
    try:
        url = urlsplit(raw.strip())
    except ValueError:
        return "other"
    if (url.scheme or url.netloc) and (url.scheme != "https" or url.netloc.lower() != "reviewresolve.co.uk"):
        return "other"
    path = url.path
    if path == "/index.html":
        path = "/"
    return path if path in published else "other"


def query_group(raw):
    words = raw.strip().lower()
    if not words:
        return "unknown"
    patterns = (
        ("brand", r"\breview\s*resolve\b"),
        ("pricing", r"\b(costs?|pricing|prices?|fees?|charges?|pay|paid|how much)\b"),
        ("appeal", r"\b(appeals?|appealing|declined|rejected|pending|status|policy violation)\b"),
        ("eligibility", r"\b(fake|spam|competitor|employee|extortion|harassment|eligible|eligibility)\b"),
        ("service", r"\b(remov\w*|delet\w*|take down)\b"),
    )
    for name, pattern in patterns:
        if re.search(pattern, words):
            return name
    return "other"


def search_report(path, published):
    totals = defaultdict(Counter)
    excluded = Counter()
    for number, row in rows(path, {"date", "country", "page", "clicks", "impressions"}):
        country = row["country"].strip().casefold()
        if country not in {"uk", "gb", "gbr", "united kingdom"}:
            excluded["other_country_rows" if country else "unknown_country_rows"] += 1
            continue
        week = start_of_week(iso_day(row["date"].strip(), number))
        device = row.get("device", "").strip().lower() or "unknown"
        if device not in {"mobile", "desktop", "tablet", "unknown"}:
            device = "other"
        group = (week, page_group(row["page"], published), query_group(row.get("query", "")), device)
        impressions = count(row["impressions"], number)
        total = totals[group]
        total["clicks"] += count(row["clicks"], number)
        total["impressions"] += impressions
        if row.get("position", "").strip():
            try:
                position = float(row["position"])
            except ValueError:
                position = 0
            if not math.isfinite(position) or position < 1:
                raise ValueError(f"Search row {number} needs a valid one-based average position.")
            total["position_impressions"] += impressions
            total["weighted_position"] += position * impressions
    result = []
    for (week, page, query, device), total in sorted(totals.items()):
        clicks, impressions = total["clicks"], total["impressions"]
        position = None
        if impressions and impressions == total["position_impressions"]:
            position = round(total["weighted_position"] / impressions, 2)
        result.append({
            "week": week, "page": page, "query_group": query, "device": device,
            "clicks": clicks, "impressions": impressions, "average_position": position,
            "ctr_percent": round(100 * clicks / impressions, 3) if impressions else None,
        })
    return dict(other_country_rows=excluded["other_country_rows"],
                unknown_country_rows=excluded["unknown_country_rows"], uk_rows=result)


def saved_report(path):
    totals = Counter()
    for number, row in rows(path, {"received_time"}):
        stamp = row["received_time"].strip()
        try:
            received = datetime.strptime(stamp, "%Y-%m-%d %H:%M:%S")
        except ValueError:
            raise ValueError(f"Leads row {number} needs the Toronto sheet's yyyy-mm-dd hh:mm:ss format.") from None
        totals[start_of_week(received.date())] += 1
    return [dict(week=week, saved_rows=total, source_unknown_rows=total)
            for week, total in sorted(totals.items())]


def outcome_report(path, published):
    result = {}
    for number, row in rows(path, {"week_start", "channel", "landing_page", "saved_enquiries"}):
        week = iso_day(row["week_start"].strip(), number)
        if week.weekday() != 0:
            raise ValueError(f"Outcomes row {number} must start on Monday.")
        channel = row["channel"].strip().lower() or "unknown"
        if channel not in CHANNELS:
            raise ValueError(f"Outcomes row {number} has an unrecognised channel.")
        page = page_group(row["landing_page"], published)
        key = (week.isoformat(), channel, page)
        if key in result:
            raise ValueError(f"Outcomes row {number} repeats a week, channel and page group.")
        measures = {
            field: count(row[field], number) if row.get(field, "").strip() else None
            for field in OUTCOME_FIELDS
        }
        if measures["saved_enquiries"] is None:
            raise ValueError(f"Outcomes row {number} needs a saved enquiry count.")
        known_counts = [measures[field] for field in OUTCOME_FIELDS[:-1] if measures[field] is not None]
        if any(later > earlier for earlier, later in zip(known_counts, known_counts[1:])):
            raise ValueError(f"Outcomes row {number} has inconsistent cohort counts.")
        if measures["first_paying_businesses"] == 0 and measures["cleared_first_payments_pence"]:
            raise ValueError(f"Outcomes row {number} records a payment without a paying business.")
        result[key] = dict(week=key[0], channel=channel, landing_page=page, **measures)
    return [result[key] for key in sorted(result)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--search", type=Path, help="Daily UK or multi-country search export")
    parser.add_argument("--leads", type=Path, help="Lead sheet CSV with Toronto received times")
    parser.add_argument("--outcomes", type=Path, help="De-identified weekly business cohorts")
    args = parser.parse_args()
    try:
        sitemap = ElementTree.parse(ROOT / "sitemap.xml")
        published = {urlsplit(loc.text).path for loc in sitemap.findall(".//{*}loc") if loc.text}
        report = {
            "uk_search": search_report(args.search, published) if args.search else None,
            "business": {
                "received_rows_by_week": saved_report(args.leads) if args.leads else None,
                "verified_cohorts": outcome_report(args.outcomes, published) if args.outcomes else None,
            },
        }
    except (OSError, UnicodeError, csv.Error, ElementTree.ParseError):
        parser.exit(2, "Could not read a CSV or the project sitemap. Check encoding and file format.\n")
    except ValueError as error:
        parser.exit(2, f"{error}\n")
    json.dump(report, sys.stdout, indent=2, allow_nan=False)
    print()


if __name__ == "__main__":
    main()
