import csv
import json
import subprocess
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory


SCRIPT = Path(__file__).with_name("weekly-report.py")


class WeeklyReportTests(unittest.TestCase):
    def run_report(self, **exports):
        with TemporaryDirectory() as folder:
            args = [sys.executable, str(SCRIPT)]
            for name, records in exports.items():
                path = Path(folder, name + ".csv")
                with path.open("w", encoding="utf-8-sig", newline="") as stream:
                    csv.writer(stream).writerows(records)
                args.extend(["--" + name, str(path)])
            return subprocess.run(args, capture_output=True, text=True, check=False)

    def test_search_is_grouped_without_disclosing_queries_or_inventing_sales(self):
        result = self.run_report(search=[
            ("date", "country", "page", "query", "device", "clicks", "impressions", "position"),
            ("2026-11-23", "gbr", "https://reviewresolve.co.uk/?private=secret", "cost secret", "mobile", 2, 10, 4),
            ("2026-11-29", "UK", "/", "removal fee", "mobile", 1, 20, 7),
            ("2026-11-30", "GB", "/secret", "", "", 0, 0, ""),
            ("2026-11-30", "CAN", "/", "", "", 2, 6, 3),
            ("2026-11-30", "", "/", "", "", 2, 6, 3),
        ])
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        self.assertNotIn("secret", result.stdout)
        search = report["uk_search"]
        self.assertEqual((search["unknown_country_rows"], search["other_country_rows"]), (1, 1))
        first, second = search["uk_rows"]
        self.assertEqual((first["query_group"], first["week"], first["ctr_percent"], first["average_position"]),
                         ("pricing", "2026-11-23", 10.0, 6.0))
        self.assertEqual((second["page"], second["device"], second["query_group"]), ("other", "unknown", "unknown"))
        self.assertIsNone(second["ctr_percent"])
        self.assertIsNone(report["business"]["verified_cohorts"])

    def test_native_toronto_weeks_unknowns_and_verified_zero_are_separate(self):
        result = self.run_report(leads=[
            ("Received time", "Name", "Additional context"),
            ("2026-11-29 23:59:59", "SECRET1", "PRIVATE1"),
            ("2026-11-30 00:00:00", "SECRET2", "PRIVATE2"),
        ], outcomes=[
            ("week_start", "channel", "landing_page", "saved_enquiries", "qualified_businesses", "first_paying_businesses"),
            ("2026-11-23", "", "", 1, "", ""),
            ("2026-11-30", "organic_search", "/", 1, 1, 0),
        ])
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)
        self.assertIsNone(report["uk_search"])
        self.assertNotIn("SECRET", result.stdout)
        self.assertNotIn("PRIVATE", result.stdout)
        business = report["business"]
        self.assertEqual([r["week"] for r in business["received_rows_by_week"]], ["2026-11-23", "2026-11-30"])
        self.assertEqual([r["source_unknown_rows"] for r in business["received_rows_by_week"]], [1, 1])
        unknown, known = business["verified_cohorts"]
        self.assertEqual(unknown["channel"], "unknown")
        self.assertIsNone(unknown["first_paying_businesses"])
        self.assertEqual(known["first_paying_businesses"], 0)

    def test_duplicate_or_impossible_cohorts_exit_before_emitting_report(self):
        headings = ("week_start", "channel", "landing_page", "saved_enquiries", "first_paying_businesses")
        row = ("2026-11-23", "direct", "/", 1, 0)
        for records in ([headings, row, row], [headings, ("2026-11-23", "direct", "/", 1, 2)]):
            with self.subTest(records=records):
                result = self.run_report(outcomes=records)
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(result.stdout, "")

    def test_unavailable_empty_and_partly_measured_position(self):
        self.assertIsNone(json.loads(self.run_report().stdout)["uk_search"])
        result = self.run_report(leads=[("Received time",)])
        self.assertEqual(json.loads(result.stdout)["business"]["received_rows_by_week"], [])
        result = self.run_report(search=[
            ("date", "country", "page", "clicks", "impressions", "position"),
            ("2026-11-23", "UK", "/", 1, 2, 4), ("2026-11-24", "UK", "/", 0, 2, ""),
        ])
        self.assertIsNone(json.loads(result.stdout)["uk_search"]["uk_rows"][0]["average_position"])


if __name__ == "__main__":
    unittest.main()
