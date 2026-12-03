# ReviewResolve UK SEO sprint

1 December 2026, Toronto time.

## Live work and outreach

- Published two Business Briefing articles about incorrect holiday hours and retail returns. Both live pages returned HTTP 200, linked to the main UK site and appeared in the Briefing’s sitemap and new RSS feed. Existing Briefing article dates were preserved. [Business Briefing](https://reviewresolve-business-briefing.piledmotor16.chatgpt.site)
- Sent six UK editorial proposals and submitted one free Scottish guest pitch. All six emails were verified in Gmail Sent. Murray Digital confirmed receipt. The recipients were screened against the registers for ReviewResolve, ReviewsBoost and ReviewRemoval, then against Gmail Sent. No prior recipients were reused in the available records. Spend was £0. [Submission register](BLOG-AND-SUBMISSION-REGISTER.md#1-december-uk-seo-sprint)

## Main-site changes

- Added original illustrated guides for UK parcel-shop operators and care-home managers. Their policy, regulator and carrier links are first-party. The care example is labelled fictional and the CQC guidance is scoped to England.
- Brought the assessment link next to the pricing summary. At 390 px, the first in-content link moved from approximately 3,492 px down the live page to 708 px in the proposed release.
- Added a contextual assessment link after Google’s free official route in eligible checker results. The primary reply, privacy, extortion and existing-report steps stay specific to their cases. The £29 preparation and £99 successful removal fees are unchanged.
- Regenerated the guide directory, 72-article blog, feed and 80-page sitemap. Both package checks passed across 3,593 internal references. Checked the two new articles and the changed assessment paths at 320, 390, 768 and 1440 px. The checker was tested across all 96 combinations. No production lead was submitted.
- The homepage and shared design files match the original commit. The homepage SHA-256 is DE1C46D892B9C6CC87F2CF6E6FFC9F8EFF92B932AF07BEBEF1D0462982959A60.

The available GitHub account has read-only access to the production repository. The release commits 139fb35 and a5fabed are retained in the local checkout and the fork. GitHub shows [pull request 1](https://github.com/krisocre/WebsiteResolve./pull/1) closed without merging, with no explanation in its comments. The primary site still serves the prior SEO release. In a live crawl, all 78 existing sitemap pages returned HTTP 200 with self-canonicals and no detected noindex directive.

## Release and measure

1. After a maintainer approves and publishes the saved changes, verify the GitHub Pages build, the two guide URLs and the 80-page production sitemap. Inspect the new guides, cost page and checker in the verified Search Console property. [Google URL Inspection](https://support.google.com/webmasters/answer/9012289)
2. In the separate Apps Script deployment, the existing health route still returned the legacy result post_required. This does not determine whether prior enquiries reached the spreadsheet. The local owner-mail and retry fixtures passed. Confirm the new bound-script deployment and owner inbox before treating owner notifications as verified. [Receiver setup](../README.md#enquiry-delivery)
3. Use UK-only Web Search data and equivalent 28-day windows to compare the home service, pricing, checker and new guide landing pages. Use a new export after the release. No verified ReviewResolve Search Console performance export was available for this sprint.
4. Compare eligible assessment enquiries and paid cases over those windows. Track editorial interest, confirmed placements and attributable enquiries separately. Prioritise sectors that send viable cases rather than expanding all possible city and industry variations.
