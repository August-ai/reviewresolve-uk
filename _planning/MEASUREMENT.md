# Weekly UK acquisition report

Run the report locally with Python 3.9 or later and existing authorised CSV exports. It reads the supplied files, writes JSON to the terminal and makes no network calls. Keep input and output files in a private location outside the project and its public build. The relative paths below are examples.

```sh
python tools/weekly-report.py --search ../private/search.csv --leads ../private/leads.csv --outcomes ../private/outcomes.csv
python tools/test_weekly_report.py
```

Each input is optional. An omitted report or an unavailable metric appears as JSON `null`. An explicitly measured zero appears as `0`. A supplied export with only its headings produces an empty list. Dates are grouped into weeks beginning on Monday. Record the export period, release dates, filters and any incomplete reporting days with each private report.

## Search performance

Supply daily rows from one non-overlapping Search Console **Web** export with the following headings. Use the source reporting date. Country, page, clicks, impressions and date are required. Device, query and position are optional. Use the one-based average position displayed in reports. For a prepared data export, convert zero-based fields before use.

```csv
date,country,page,query,device,clicks,impressions,position
2026-11-23,GBR,https://reviewresolve.co.uk/,google review removal uk,mobile,2,40,8.5
```

This fictional row does not represent a performance baseline. If an existing export was already filtered to the UK or a single page, supply the known fixed value on its rows. Use the dimensions actually present. Search Console's separate daily, page, query and country summary tabs cannot be combined into observed daily query/page rows. A report based on visible queries may omit anonymised queries. Keep export-level totals available separately. [Google Search Console performance report](https://support.google.com/webmasters/answer/7576553?hl=en-GB)

UK, GB, GBR and United Kingdom are recognised. Rows from other countries and those missing a country are counted separately outside the UK results. Results group by week, site page, device and query intent. Query groups use case-insensitive English wording for brand, pricing, appeal, eligibility and service in that order. Unmatched text becomes `other`. Missing query or device becomes `unknown`. Raw queries never appear in the output. Page values are limited to canonical paths in the project sitemap, with parameters and fragments removed. Other paths and external locations become `other`.

Click-through rate uses summed clicks divided by summed impressions. Average position is weighted by impressions and is available only when the whole group has position coverage and positive impressions. It describes the exported observations, which can span several searches and locations.

## Received business enquiries

`--leads` accepts the existing UTF-8 sheet CSV. Its **Received time** column uses the sheet's displayed Toronto format, for example `2026-11-29 23:59:59`. The importer counts one saved row per timestamped record and ignores all other columns. It does not use names, email, business or review links, additional context or request identifiers. No column changes are needed. The resulting figures include any test or duplicate rows still present in the supplied export. Use a private filtered copy to exclude known fixtures. Source is unknown for each of these rows.

## Qualified enquiries and payments

`--outcomes` accepts an already de-identified weekly cohort table prepared from authorised records. It is usable independently of the native lead sheet. Each row represents a mutually exclusive group by **enquiry week**, recorded channel and landing page. When a business has several enquiries, attribute its first payment once to its qualifying enquiry cohort under one consistent documented rule. Count a paying client after the first preparation payment clears. Allow the cohort time to mature and record the cut-off date privately.

```csv
week_start,channel,landing_page,saved_enquiries,qualified_enquiries,qualified_businesses,first_paying_businesses,cleared_first_payments_pence
2026-11-23,organic_search,/,8,5,4,2,5800
2026-11-23,unknown,,3,,,,
```

These figures are fictional. Supply the four headings through `saved_enquiries` and any known outcome columns. Leave unavailable values blank. Monetary amounts are actual first preparation receipts in whole pence. Later success fees are outside that measure. Qualified enquiries come from identifiable UK businesses with a review concern within scope. Count independent businesses once in business measures. Paid and qualified measures must use the same cohort definition. Valid channel values are `organic_search`, `paid_search`, `direct`, `referral`, `other` and `unknown`. A blank channel also means unknown. Use an attributed channel only when it is actually recorded.

The raw receipt and verified cohort views may cover the same enquiries. Read them alongside each other. Summing the two would double count. Report search results and payments separately. If both sources genuinely record a page, comparisons can use the same page and week. Private data can still leave individual queries, devices and sales unconnected. Keep that uncertainty when deciding what to publish next.
