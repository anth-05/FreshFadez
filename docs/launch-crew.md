# Launch crew, 20 December 2026

## Decisions (Genisis, Chief)
- **Keep the look, change the order.** His own photos are the strongest asset. The price list follows the hero (owner's request) and haircut photos are round (client's wish), shown large.
- **Lead with "kapper Lelystad".** It has about five times the local searches of "barbershop Lelystad".
- **No reviews or results on the page**, because there are none we can check yet. The "proof" part stays open until real Google reviews arrive.
- **Two bystanders, one of them a child, were cropped out** of the haircut photos.
- What would change our mind: Search Console data showing other search terms bring bookings.

## Keywords
Google Keyword Planner through Adspirer, 20 December 2026. Average monthly searches; estimates.

| Keyword | Lelystad | Netherlands | Competition | Page |
|---|---|---|---|---|
| kapper lelystad | 1,900 | 2,900 | low | Home |
| kapsalon lelystad | 480 | 590 | low | not targeted: he is a barbershop |
| barber / barbershop lelystad | 390 | 590 | low | Home, Over ons |
| kapper lelystad centrum | 170 | 260 | low | Contact |
| krullen kapper lelystad | 140 | 210 | low | Ons werk (curls, partly) |
| taper fade | - | 27,100 | low | Ons werk |
| drop fade | - | 2,400 | low | Ons werk |
| skin fade | - | 1,300 | low | Ons werk |

## Legal check (research, not legal advice)
| Item | Result |
|---|---|
| Privacy policy, no cookies or trackers, fonts self-hosted | Green, once the owner confirms the text matches how he works |
| KVK number, VAT id and registered name on the site ([ACM](https://www.acm.nl/nl/onderwerpen/verkoop-aan-consumenten/verkopen-aan-consumenten/uw-bedrijf-vindbaar-en-aanspreekbaar/)) | **Red** until filled in |
| Terms promise cancelling through the booking system | Built 31 December 2026: link in the confirmation email. Green once the emails are switched on (`MAIL_KEY`) |
| Full price charged for a no-show or late cancellation | Amber: have a lawyer check that this is reasonable |
| 14-day withdrawal right, and the withdrawal button required since 19 June 2026 ([ACM](https://www.acm.nl/nl/node/29267)) | Amber: unsure whether a dated barber appointment is exempt; ask a lawyer |
| Permission from the people in the haircut photos | Amber: ask the owner |
| Processor agreements with Render, MongoDB, Mollie and Branch | Amber: owner's task |

## 20-point check
1 privacy: pass · 2 terms: pass, see red item above · 3 secrets: pass, none found in the full git history · 4 HTTPS: Render redirects; HSTS header to add · 5 cookies: n/a, none · 6 titles and descriptions: pass · 7 share image: pass · 8 favicons: pass · 9 sitemap and robots: pass, 16 pages · 10 alt text: pass · 11 images: pass, largest page image 54 KB · 12 speed: pass, Lighthouse mobile 99-100 on a local server · 13 contrast: pass (axe) · 14 responsive: pass, 360-1440 · 15 404 page: pass locally; check on Render · 16 links: pass, internal · 17 form checks: pass with a simulated API; do one real test booking · 18 spam: pass, hidden field and limits · 19 analytics: open, owner's choice · 20 clear button: pass

## Happy and sad flows
Every flow below was run in a browser against the running backend, with a stand-in for MongoDB and Mollie: paying, cancelling and resuming a payment, offline, lost answers, double clicks, a time taken meanwhile, server and Mollie down, slow start, past midnight, other time zones, no JavaScript, and in the portal login, walk-ins, moving, editing, blocking, cancelling and wiping. The backend cases are in `Backend/test/flows.test.js`.

Still to try once on the real site: one booking with a real Mollie test payment, and one on an iPhone.

## Set by hand in Render (website → Headers, path `/*`)
- `X-Frame-Options: DENY`
- `X-Content-Type-Options: nosniff`
- `Strict-Transport-Security: max-age=31536000`
- `Referrer-Policy: strict-origin-when-cross-origin`
