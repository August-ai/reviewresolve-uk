# ReviewResolve.co.uk

An independent local website project for UK business Google review removal.

## Preview and build

No dependencies or installation required. Use Node.js 20 or newer.

```sh
npm run preview
npm run check
npm run build
```

Preview: http://127.0.0.1:4187/. Build output: `dist/`. You can also open `index.html` directly.

## Brand and service

- Navy, cobalt and white with locally served DM Sans typography. The homepage shows UK service coverage, the fee schedule and Luke’s attributed testimonial. The illustrative British shopfront is an AI-generated image. Responsive layouts, keyboard navigation and reduced-motion support.
- UK business locations only. £29 upfront per accepted review plus £99 per successful removal, as supplied by the owner. Any applicable tax is confirmed before payment; no VAT status is invented.
- Pricing calculator supports 1–50 reviews and partial removal outcomes. Assessment quantity stays in sync.
- Luke Hapher's existing ReviewRemoval quote and photo are reused with permission supplied by the owner. Attribution remains ReviewRemoval; it does not imply Luke is a UK customer of this new brand. No aggregate ratings, customer volumes, turnaround promises or success rates have been copied.
- No changes to ReviewRemoval.ca or ReviewsBoost.ca.

## Enquiry delivery

The assessment form sends enquiries to a dedicated Google Apps Script web app. The web app records each enquiry on the `Leads` tab of the bound spreadsheet and confirms it with a request reference. A retry of the same submission keeps the same reference and writes one row. Check the sheet for enquiries with status `New`.

1. Open [ReviewResolve UK Leads](https://docs.google.com/spreadsheets/d/1EuCL171-xTixbFXiMRtgl4LXT1NNa_-xOrc-k5wnJi4/edit) and choose **Extensions → Apps Script**.
2. Paste `apps-script/Code.gs` into `Code.gs`. In **Project Settings**, enable **Show "appsscript.json" manifest file in editor**, then replace its contents with `apps-script/appsscript.json`.
3. Save, select `setupReviewResolve`, and click **Run**. Authorise the spreadsheet access so the script can write to the bound `Leads` tab.
4. Choose **Deploy → New deployment → Web app**. Select **Me** under **Execute as** and **Anyone** under **Who has access** so visitors can submit without a Google login. Keep the spreadsheet sharing private. Copy the web app URL ending in `/exec`. [Google Apps Script web app deployment](https://developers.google.com/apps-script/guides/web)
5. Set `enquiryEndpoint` in `config.js` to that `/exec` URL and rebuild using `npm run build`. Test the form on the preview with a synthetic enquiry, verify that one row appears in `Leads`, then publish the configured site and repeat the check on the public origin.

An empty `enquiryEndpoint` keeps the preview in download mode. Update the public privacy information with the actual operator identity, contact details and retention arrangements before accepting enquiries. The prepared Sheets integration stores names, contact details and review information for assessment follow-up. Keep spreadsheet credentials in Google and use only the public web app URL in `config.js`.

## Domain and publication

The requested domain is used in metadata and the sitemap. No DNS records were changed, no domain was purchased, and this local folder has not been deployed. Publish the contents of `dist/` after the launch configuration is completed. Serve `404.html` for missing pages.

## Source references

- Existing service and Luke quote/photo: `C:/Users/alkhi/ReviewStars`, https://reviewremoval.ca/
- Service presentation reference: `C:/Users/alkhi/BarberShopRevolution/WebsiteRv`, https://reviewsboost.ca/
- Google Maps contribution policy: https://support.google.com/contributionpolicy/answer/7400114

The photo file is copied from `ReviewStars/assets/frontmanreviewremoval.webp`. Public assets are self-contained; no remote fonts, analytics or tracking scripts are loaded. DM Sans and Lora are distributed with their OFL licences in assets/.
