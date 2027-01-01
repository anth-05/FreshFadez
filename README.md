# Fresh Fadez

Website and booking system for barbershop Fresh Fadez in Lelystad.

| Folder | What it is |
|---|---|
| `site-src/` | Source of the public pages. **Edit here.** |
| `Frontend/` | What Render publishes. The public `.html` files and `sitemap.xml` are built, so changes made there get overwritten. `css/`, `js/`, `images/` and the two `barber-*.html` pages are edited directly. |
| `Backend/` | Booking API (Express, MongoDB, Mollie) |

## Change the website
1. Business details, prices, opening hours, the other barbers' Calendly links: `site-src/config.mjs`. Page texts: `site-src/pages.mjs`. Booking popup and terms: `site-src/strings.mjs`.
2. Run `node site-src/build.mjs`. It lists the details that are still empty; those are left off the site.
3. Commit both `site-src/` and `Frontend/`.

Prices also live in `Backend/src/scripts/seed.js` and hours in `Backend/src/config/businessHours.js`. Keep them the same.

**Holidays:** set `HOLIDAYS` in `Backend/src/config/businessHours.js`, run the build and deploy both services. The days are greyed out on the website and customers can't book them. For something short-term the barber can block a period himself in the portal.

Google Analytics (GA4 `G-KCN221VXRF`, property "Fresh Fadez" in the Branch account) runs from `Frontend/js/track.js` and only loads after the visitor accepts the cookie notice. Empty `ga4` there to switch it off.

`Frontend/google949aebf0c0a00c0a.html` proves ownership to Google Search Console. Don't remove it.

## Emails and cancelling
After booking (and paying the fee, if that is on) the customer gets an email with a private link to `annuleren.html` / `en/cancel.html`. Cancelling there frees the time, emails the shop (`SHOP_EMAIL`) and the customer, and, when it is at least 24 hours ahead, keeps the paid booking fee for 24 hours. A new appointment booked through the link on that page or in the email uses that fee, so it isn't paid twice; otherwise it goes back through Mollie automatically (`Backend/src/lib/credit.js`, `refundDue` in `mollie.js`). Later than that nothing is refunded or charged; the shop's email says so.

The emails go through Branch's server (`backend/routes/clientMail.js` in the Branch repo). On Render, give the **same** random secret of at least 32 characters to both services: `MAIL_KEY` here, `FRESHFADEZ_MAIL_KEY` at Branch. Also set `MAIL_URL` and `SHOP_EMAIL` here (see `render.yaml`). Without `MAIL_KEY` no emails go out and the website doesn't promise any. Emails and refunds that fail are tried again for 2 days; after that the shop gets an email to refund it in Mollie. On Render's free plan the server sleeps without visitors, so a refund can go out later than those 24 hours: when the next visitor wakes it. Changing `SESSION_SECRET` breaks cancel links that were already sent.

## Tests
In `Backend/`: `npm test` (everything, downloads a test database the first time) or `npm run test:security` (privacy checks, no database needed). Set `TEST_MONGODB_URI` to use a database you already run instead of the download.
