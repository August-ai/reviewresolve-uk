# ReviewResolve.co.uk

An independent local website project for UK business Google review removal.

## Preview and build

No dependencies or installation required. Use Node.js 20 or newer.

```sh
npm run preview
npm run check
npm run build
```

Open the [local homepage](http://127.0.0.1:4187/) or the [review help directory](http://127.0.0.1:4187/guides/) after starting the preview. The build writes the public site to `dist/`. Run `node server.cjs --dist` to inspect that artifact.

## Brand and service

- Navy, cobalt and white with locally served DM Sans typography. The homepage shows UK service coverage, the fee schedule and Luke’s attributed testimonial. The illustrative British shopfront is an AI-generated image. Responsive layouts, keyboard navigation and reduced-motion support.
- UK business locations only. £29 upfront per accepted review plus £99 per successful removal, as supplied by the owner. Any applicable tax is confirmed before payment; no VAT status is invented.
- Pricing calculator supports 1–50 reviews and partial removal outcomes. Assessment quantity stays in sync.
- Luke Hapher's quote and photo are used with permission. His feedback describes a previous review removal engagement.

## Enquiry delivery

The assessment form sends enquiries to a dedicated Google Apps Script web app. The minimum is a name, a business name and a reply email. The review count defaults to one. The web app records each enquiry on the `Leads` tab of the bound spreadsheet. Columns A to H are Received time (Toronto), Service + number of reviews, Name, Business name, Email, Business link, Review link, and Additional context. The Business link column can contain a link or plain-text business details. A retry of the same submission keeps the same request reference and writes one row.

The owner email lists the website, name, business, email address, submitted links, number of reviews requested and paid status. UK enquiries show `Paid: Unknown` because the UK form does not collect ad attribution.

1. Open [ReviewResolve UK Leads](https://docs.google.com/spreadsheets/d/1EuCL171-xTixbFXiMRtgl4LXT1NNa_-xOrc-k5wnJi4/edit) and choose **Extensions → Apps Script**.
2. In that existing UK project, replace `Code.gs` with [apps-script/Code.gs](apps-script/Code.gs). In **Project Settings**, enable **Show "appsscript.json" manifest file in editor**, then replace the manifest with [apps-script/appsscript.json](apps-script/appsscript.json). It includes permissions for the lead sheet, owner notifications and the CRM request.
3. In **Project Settings → Script properties**, set `NOTIFICATION_EMAIL` to the single inbox where you want to receive UK leads. Save the project, select `setupReviewResolve` and click **Run**. Authorise spreadsheet access and permission to send email from the account running the web app.
4. To check delivery to that inbox, run `sendReviewResolveTestEmail` once in the editor and look for the test message, including in spam. This test does not create a lead.
5. Under **Deploy → Manage deployments**, edit the current UK web app, choose **New version** and click **Deploy**. Keep the existing UK `/exec` URL configured in `config.js`, with **Me** as the executing account and **Anyone** as the access setting. [Google Apps Script web app deployment](https://developers.google.com/apps-script/guides/web)
6. Open the existing `/exec` URL with `?health=1` appended. For this release, look for `version: "2026-12-04-direct-crm"` and `ready: true`. The readiness check verifies access to the lead sheet and its expected headers. Use the inbox test in step 4 to check email delivery.

For immediate CRM delivery, add the shared `deploy/apps-script-crm-webhook.gs` sender from the CRM repository as a script file before publishing the version. In **Script properties**, set `CRM_ORIGIN` to `https://crm.reviewremoval.ca`, `CRM_BRAND` to `reviewresolve`, and `CRM_WEBHOOK_SECRET` to the matching ReviewResolve signing secret. Add a time-driven trigger for `retryCrmLeadForwarding` to retry failed delivery. The form saves each inquiry before posting it to the CRM. The existing CRM sheet sync can recover saved inquiries using the same request reference.

The handler saves each new lead and marks its notification as pending before sending the owner email. If sending fails, the enquiry stays in the sheet. To retry pending notifications, run `retryReviewResolveEmails` in the Apps Script editor. For automatic retries, add an hourly trigger under **Triggers → Add trigger → retryReviewResolveEmails → Time-driven → Hour timer → Every hour**.

If a note in column B stays at `email:sending` after an interrupted execution, check the owner inbox for that enquiry before retrying. If the email is missing, change that cell's **note** to `email:pending` and run the retry function. Rows created before email notifications were enabled are excluded.

An empty `enquiryEndpoint` keeps the preview in download mode. The privacy notice uses `support@reviewresolve.co.uk` for enquiries about personal information. Verify that the address receives mail before enabling public submissions. Keep spreadsheet credentials in Google and use only the public web app URL in `config.js`.

Review the `Leads` tab and owner inbox regularly and remove assessment-only enquiries from both within 90 days of receipt. Keep any required paid work records under the applicable service and business retention arrangements.

## Domain and publication

The site uses `reviewresolve.co.uk` as its canonical domain. The sitemap supplies the page inventory to the builder, preview and checker. When adding a guide, include the canonical directory URL in `sitemap.xml`, add an editorial link from the relevant directory or service section, and register any new assets in `public-files.cjs`.

For a significant change to a page outside the article collection, record the date in its `<lastmod>` entry. Article entries use the date in their editorial source.

For GitHub Pages, select **Settings → Pages → Build and deployment → Source → GitHub Actions** using a repository maintainer account. The Pages workflow runs the checks and publishes `dist/` on a push to `main` or a manual run. The artifact includes the custom domain and nested 404 recovery. [GitHub Pages publishing sources](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

After release, check the public directory, all three linked guides, the custom-domain sitemap and a deep missing URL. Verify an approved synthetic enquiry with plain-text business details against the deployed Apps Script version. Record the website release and first observed recrawl separately in the [acquisition plan](_planning/UK-SEO-PLAN.md).

The [50 article titles and directory roadmap](_planning/UK-EDITORIAL-DIRECTORY.md) are editorial working files outside the published site.

## Blog publishing

Edit article sources in `content/blog/`. Each article has an audience, a lead illustration, an optional worked study and links to primary sources. The original collection uses assigned editorial dates beginning in October 2022. For new articles, set `published` to the original release date. Add `updated` after a substantive revision on a later date. Unrevised articles display their publication date only.

When updating guidance, check the relevant official instructions for the UK reader, revise the affected paragraph and update its source link when needed. Set `updateNote` to one sentence describing the change. The blog uses it to show readers what changed and surface recent revisions.

Articles use the ReviewResolve editorial byline by default. `content/blog-contributors.json` lists eight suggested pen names. For an individually authored article, set `contributor` to the identifier for the writer’s approved public name. Keep author-to-article approvals in the editorial records. A name is shown on the site only when an article has that credit. With 50 articles, a 50% editorial and 50% individually authored split would require 25 verified individual credits.

The blog’s policy timeline reads `content/review-history.json`. Record each announcement or legislative milestone with its original date and primary source, plus a relevant ReviewResolve guide.

Add every new article to `content/guide-directory.json` with a task, business type and useful search terms. Run `npm run blog` after changes. It refreshes the public articles, help directory, blog index, editorial page, feed, study data and sitemap. Commit the generated files alongside the source. For new or revised illustrations, edit `tools/blog-art.py` and run it with Python and Pillow. The release build uses the committed WebP files and Node.js alone.

## Source references

- Google Maps contribution policy: https://support.google.com/contributionpolicy/answer/7400114

Public assets are self-contained. DM Sans and Lora are distributed with their OFL licences in assets/.
