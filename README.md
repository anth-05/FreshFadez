# Fresh Fadez

Website and booking system for barbershop Fresh Fadez in Lelystad.

| Folder | What it is |
|---|---|
| `site-src/` | Source of the public pages. **Edit here.** |
| `Frontend/` | What Render publishes. The public `.html` files and `sitemap.xml` are built, so changes made there get overwritten. `css/`, `js/`, `images/` and the two `barber-*.html` pages are edited directly. |
| `Backend/` | Booking API (Express, MongoDB, Mollie) |

## Change the website
1. Business details, prices, opening hours, Jonevan's link: `site-src/config.mjs`. Page texts: `site-src/pages.mjs`. Booking popup and terms: `site-src/strings.mjs`.
2. Run `node site-src/build.mjs`. It lists the details that are still empty; those are left off the site.
3. Commit both `site-src/` and `Frontend/`.

Prices also live in `Backend/src/scripts/seed.js` and hours in `Backend/src/config/businessHours.js`. Keep them the same.

Google Analytics (GA4 `G-KCN221VXRF`, property "Fresh Fadez" in the Branch account) runs from `Frontend/js/track.js` and only loads after the visitor accepts the cookie notice. Empty `ga4` there to switch it off.

`Frontend/google949aebf0c0a00c0a.html` proves ownership to Google Search Console. Don't remove it.

## Tests
In `Backend/`: `npm test` (everything, downloads a test database the first time) or `npm run test:security` (privacy checks, no database needed). Set `TEST_MONGODB_URI` to use a database you already run instead of the download.
