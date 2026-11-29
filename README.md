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

## Enquiry delivery — still to configure

`config.js` intentionally has an empty `enquiryEndpoint`. The owner supplied UK fees but has not yet supplied or selected a UK enquiry inbox/pipeline. The local preview validates the form, prepares a downloadable request and explicitly says it has not been sent. It does not transmit data to the Canadian sites or invent a successful submission.

To enable delivery, set a confirmed HTTPS endpoint in `config.js`. It must accept URL-encoded POST requests, allow the site origin through CORS, validate input and UK location on the server, provide spam protection/rate limiting, and return JSON `{"result":"success"}` only after the request is durably accepted and notifications are arranged. The UI handles failure/timeouts without discarding the user's input. Do not put private credentials into browser code.

Before public launch, replace the preview privacy information with the actual operator identity, contact details, retention and processor information; confirm business-specific service/cancellation terms and tax treatment; and configure the enquiry destination. `privacy.html` and `terms.html` describe the current local preview and proposed pricing; they are not a completed UK legal policy pack.

## Domain and publication

The requested domain is used in metadata and the sitemap. No DNS records were changed, no domain was purchased, and this local folder has not been deployed. Publish the contents of `dist/` after the launch configuration is completed. Serve `404.html` for missing pages.

## Source references

- Existing service and Luke quote/photo: `C:/Users/alkhi/ReviewStars`, https://reviewremoval.ca/
- Service presentation reference: `C:/Users/alkhi/BarberShopRevolution/WebsiteRv`, https://reviewsboost.ca/
- Google Maps contribution policy: https://support.google.com/contributionpolicy/answer/7400114

The photo file is copied from `ReviewStars/assets/frontmanreviewremoval.webp`. Public assets are self-contained; no remote fonts, analytics or tracking scripts are loaded. DM Sans and Lora are distributed with their OFL licences in assets/.
