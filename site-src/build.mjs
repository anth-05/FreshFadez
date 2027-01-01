// Builds the website pages in Frontend/ (Dutch at the root, English under /en/).
// Run from anywhere:  node site-src/build.mjs   (no packages needed)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import C from './config.mjs';
import P from './pages.mjs';
import S from './strings.mjs';
import { HOLIDAYS } from '../Backend/src/config/businessHours.js';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'Frontend');
const FILES = { home: { nl: '', en: 'en/' }, work: { nl: 'ons-werk.html', en: 'en/our-work.html' }, prices: { nl: 'prijzen.html', en: 'en/prices.html' }, about: { nl: 'over-ons.html', en: 'en/about.html' }, faq: { nl: 'vragen.html', en: 'en/faq.html' }, contact: { nl: 'contact.html', en: 'en/contact.html' }, terms: { nl: 'voorwaarden.html', en: 'en/terms.html' }, privacy: { nl: 'privacy.html', en: 'en/privacy.html' }, cancel: { nl: 'annuleren.html', en: 'en/cancel.html' } };
// Reached from the confirmation email only: kept out of search engines, the sitemap and statistics.
const PRIVATE = ['cancel'];
const url = (page, lang) => `${C.site}/${FILES[page][lang]}`;
const vars = { ...C, legal: C.legalName || 'Fresh Fadez' };
const fill = (s, u = {}) => s.replace(/\{(\w+)\}/g, (m, k) => { const v = { ...vars, ...u }[k]; return typeof v === 'string' ? v : m; });
// Link to a page from any other page; `base` is the way back to the root.
const to = (page, lang, base) => `${base}${FILES[page][lang]}`;
const urls = (lang, base) => ({ u_terms: to('terms', lang, base), u_privacy: to('privacy', lang, base) });
const euro = (n, lang) => (lang === 'en' ? `€${n.toFixed(2)}` : `€ ${n.toFixed(2).replace('.', ',')}`);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const strip = (s) => fill(s).replace(/<[^>]+>/g, '');
const json = (o) => JSON.stringify(o, null, 1).replace(/</g, '\\u003c');
// Only our own files and the booking API; no outside scripts can run on the site.
const CSP = "default-src 'none'; script-src 'self' https://www.googletagmanager.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://*.google-analytics.com https://*.googletagmanager.com; font-src 'self'; connect-src 'self' https://freshfadez-api.onrender.com http://localhost:3000 https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com; manifest-src 'self'; form-action 'none'; base-uri 'none'";
const MAP = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Fresh Fadez, ${C.street}, ${C.postcode} ${C.city}`)}`;

const ICONS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="ff-scissors" viewBox="20 2 24 32"><g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M25 5l12 20"/><path d="M39 5L27 25"/><circle cx="26" cy="29.5" r="3.3"/><circle cx="38" cy="29.5" r="3.3"/></g></symbol>
${Object.entries({ back: 'M19 12H5M11 6l-6 6 6 6', 'chev-l': 'M15 6l-6 6 6 6', 'chev-r': 'M9 6l6 6-6 6', close: 'M6 6l12 12M18 6L6 18', check: 'M5 12.5 10 17.5 19 7.5', plus: 'M12 5v14M5 12h14', up: 'M12 19V5M5.5 11.5 12 5l6.5 6.5' })
    .map(([id, d]) => `<symbol id="ff-${id}" viewBox="0 0 24 24"><path d="${d}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></symbol>`).join('\n')}
<symbol id="ff-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.25" stroke="currentColor" stroke-width="1.75" fill="none"/><path d="M12 7.5V12l3 2" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" fill="none"/></symbol>
</defs></svg>`;
const icon = (id, size) => `<svg width="${size}" height="${size}" aria-hidden="true"><use href="#ff-${id}"/></svg>`;

function head({ page, lang, title, desc, base, extra = '', robots = 'index,follow,max-image-preview:large' }) {
  const links = page && !PRIVATE.includes(page) ? `<link rel="canonical" href="${url(page, lang)}">
<link rel="alternate" hreflang="nl" href="${url(page, 'nl')}">
<link rel="alternate" hreflang="en" href="${url(page, 'en')}">
<link rel="alternate" hreflang="x-default" href="${url(page, 'nl')}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Fresh Fadez">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(page === 'home' ? P[lang].og : desc)}">
<meta property="og:url" content="${url(page, lang)}">
<meta property="og:image" content="${C.site}/images/og-image.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(P[lang].heroAlt)}">
<meta property="og:locale" content="${lang === 'en' ? 'en_GB' : 'nl_NL'}">
<meta name="twitter:card" content="summary_large_image">` : '';
  return `<!DOCTYPE html>
<!-- Built by site-src/build.mjs. Edit the files in site-src/, not this one. -->
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title>
${desc ? `<meta name="description" content="${esc(desc)}">\n` : ''}<meta name="robots" content="${robots}">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="theme-color" content="#121417">
<link rel="icon" href="${base}favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="${base}images/favicon-32.png">
<link rel="apple-touch-icon" href="${base}images/apple-touch-icon.png">
<link rel="preload" href="${base}fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
${links}
<link rel="stylesheet" href="${base}css/site.css">
${extra}</head>`;
}

function langSwitch(page, lang, base) {
  const one = (l) => (l === lang ? `<span aria-current="true">${l.toUpperCase()}</span>` : `<a href="${to(page, l, base)}" hreflang="${l}" lang="${l}" aria-label="${l === 'en' ? 'English' : 'Nederlands'}">${l.toUpperCase()}</a>`);
  return `<div class="langs" role="group" aria-label="${P[lang].langs}">${one('nl')}<span aria-hidden="true">|</span>${one('en')}</div>`;
}

function footer(lang, base) {
  const t = P[lang];
  const legal = [C.kvk && `${t.kvk} ${C.kvk}`, C.btw && `${t.btw} ${C.btw}`].filter(Boolean).join('<br>');
  return `<footer class="footer">
  <div class="footer-inner wrap">
    <div>
      <div class="footer-brand"><img class="mark" src="${base}images/ff-logo-dark.svg" alt="" width="39" height="29"><span class="bw"><span class="bn">FRESHFADEZ</span></span><span>© ${C.updated.slice(0, 4)}</span></div>
      <p class="footer-biz">${C.legalName ? `${C.legalName}<br>` : ''}${C.street}, ${C.postcode} ${C.city}${legal ? `<br>${legal}` : ''}</p>
    </div>
    <div class="footer-links">
      <a href="${to('terms', lang, base)}">${t.terms}</a>
      <a href="${to('privacy', lang, base)}">${t.privacy}</a>
      <a class="footer-barber" href="${base}barber-login.html" rel="nofollow">${t.barber}</a>
    </div>
    <p class="powered"><span>${t.powered}</span> <a href="https://branch.nu" target="_blank" rel="noopener"><img src="${base}images/branch-logo-icon.png" alt="" width="16" height="9">Branch</a></p>
  </div>
</footer>`;
}

function popup(lang, base) {
  const t = P[lang], s = S[lang];
  const close = `<button type="button" class="bk-icon-btn right" data-bk-close aria-label="${t.bkClose}">${icon('close', 18)}</button>`;
  const back = (n) => `<button type="button" class="bk-icon-btn left" id="bk-back-${n}" aria-label="${t.bkBack}">${icon('back', 18)}</button>`;
  const field = (id, label, attrs, req = true) => `<label class="bk-label" for="${id}">${label}<input class="bk-field" id="${id}" ${attrs}${req ? ` required aria-describedby="${id}-msg"` : ''}>${req ? `<span class="bk-msg" id="${id}-msg" role="alert"></span>` : ''}</label>`;
  return `<div class="bk-overlay" id="bk-overlay" aria-hidden="true">
  <section class="bk-panel" id="bk-panel" role="dialog" aria-modal="true" aria-label="${t.cta}" tabindex="-1">
    <div class="bk-progress" id="bk-progress" aria-hidden="true"><span class="bk-dot" data-dot="1"></span><span class="bk-dot" data-dot="2"></span><span class="bk-dot" data-dot="3"></span></div>

    <div class="bk-step" id="bk-step-1" data-step="1">
      <div class="bk-head"><h2 class="bk-head-title">${s.modal_step1_title}</h2>${close}</div>
      <p class="bk-credit" data-credit hidden>${s.pay_credit_note}</p>
      <div class="bk-service-groups" id="bk-service-groups"></div>
      <div class="bk-footer">
        <div><div class="bk-total-label">${s.modal_total}</div><div class="bk-total-price" id="bk-total-price">${euro(0, lang)}</div></div>
        <button type="button" class="bk-cta disabled" id="bk-go-time">${s.modal_choose_time}</button>
      </div>
    </div>

    <div class="bk-step" id="bk-step-2" data-step="2">
      <div class="bk-head">${back(2)}<h2 class="bk-head-title">${s.modal_step2_title}</h2>${close}</div>
      <div class="bk-info-row"><span class="bk-info-mark"><img src="${base}images/ff-logo-white.svg" alt="" width="23" height="17"></span><div><div class="bk-info-name">Fresh Fadez</div><div class="bk-info-sub">${C.street}, ${C.city}</div></div></div>
      <p class="bk-credit" data-credit hidden>${s.pay_credit_note}</p>
      <p class="bk-credit" id="bk-holiday" hidden></p>
      <div class="bk-date-row">
        <button type="button" class="bk-date-nav" id="bk-date-prev" aria-label="${t.bkWeekPrev}">${icon('chev-l', 16)}</button>
        <div class="bk-date-strip" id="bk-date-strip"></div>
        <button type="button" class="bk-date-nav" id="bk-date-next" aria-label="${t.bkWeekNext}">${icon('chev-r', 16)}</button>
      </div>
      <div class="bk-error bk-time-error" id="time-error" role="alert"></div>
      <div class="bk-time-section" id="bk-time-section" hidden><div class="bk-time-label" id="bk-time-label"></div><div class="bk-time-grid" id="bk-time-grid" aria-live="polite"></div></div>
    </div>

    <div class="bk-step" id="bk-step-3" data-step="3">
      <div class="bk-head">${back(3)}<h2 class="bk-head-title">${s.modal_step3_title}</h2>${close}</div>
      <div class="bk-required">${s.modal_required}</div>
      <div class="bk-form">
        <div class="bk-row">
          ${field('f-first', t.l_first, 'autocomplete="given-name" maxlength="50"')}
          ${field('f-last', t.l_last, 'autocomplete="family-name" maxlength="50"')}
        </div>
        ${field('f-email', t.l_email, 'type="email" autocomplete="email" maxlength="254"')}
        ${field('f-phone', t.l_phone, 'type="tel" autocomplete="tel" maxlength="20"')}
        ${field('f-notes', t.l_notes, 'maxlength="500"', false)}
        <div class="bk-hp" aria-hidden="true"><label for="f-website">Website</label><input id="f-website" type="text" tabindex="-1" autocomplete="off"></div>
        <div class="bk-summary">
          <div class="bk-summary-line" id="summary-line"></div>
          <div class="bk-summary-meta" id="summary-duration"></div>
          <div id="summary-items"></div>
          <div class="bk-summary-total"><span>${s.modal_total}</span><span id="summary-total"></span></div>
          <div class="bk-fee" id="summary-fee" hidden><div class="bk-fee-row"><span id="summary-fee-label">${s.pay_fee_label}</span><span id="summary-fee-amount"></span></div><div class="bk-fee-note" id="summary-fee-note"></div></div>
        </div>
        <label class="bk-checkline"><input id="f-agree" type="checkbox" required aria-describedby="f-agree-msg"><span>${esc(s.modal_agree)}</span></label>
        <span class="bk-msg" id="f-agree-msg" role="alert"></span>
        <details class="bk-policy"><summary>${s.modal_read_policy}</summary><ol class="bk-terms">${[1, 2, 3, 4, 5].map((n) => `<li><strong>${s[`pol${n}_title`]}</strong>${termBodies(s, n)}</li>`).join('')}</ol></details>
        <p class="bk-privacy">${fill(t.bkPrivacy, urls(lang, base))}</p>
        <div class="bk-error" id="booking-error" role="alert"></div>
        <button type="button" class="bk-cta" id="confirm-btn">${s.modal_confirm}</button>
      </div>
    </div>

    <div class="bk-step step4" id="bk-step-4" data-step="4">
      <div class="bk-check-badge" id="bk-result-badge">${icon('check', 32)}</div>
      <h2 class="bk-step4-title" id="bk-result-title" role="status">${s.modal_step4_title}</h2>
      <div class="bk-receipt" id="bk-receipt"><div class="bk-receipt-line" id="confirm-line"></div><div class="bk-receipt-sub" id="confirm-total"></div></div>
      <p class="bk-keep" id="bk-keep">${s.modal_keep} <a href="tel:${C.phone}">${C.phoneLabel}</a>.</p>
      <div class="bk-done-actions" id="bk-done-actions"><button type="button" class="bk-cta" data-bk-close>${s.modal_close}</button><button type="button" class="bk-cta outline" id="bk-restart">${s.modal_restart}</button></div>
    </div>
  </section>
</div>`;
}
function termBodies(s, n) {
  return Object.keys(s).filter((k) => k.startsWith(`pol${n}_body`)).map((k) => `<p>${s[k]}</p>`).join('');
}

const ld = (o) => `<script type="application/ld+json">${json(o)}</script>\n`;
function businessSchema(lang) {
  const t = P[lang];
  return ld({
    '@context': 'https://schema.org', '@type': 'HairSalon', '@id': `${C.site}/#business`, name: 'Fresh Fadez', ...(C.legalName && { legalName: C.legalName }),
    ...(C.btw && { vatID: C.btw }), description: t.desc, url: `${C.site}/`, image: `${C.site}/images/og-image.jpg`, logo: `${C.site}/images/ff-logo-dark.png`,
    address: { '@type': 'PostalAddress', streetAddress: C.street, postalCode: C.postcode, addressLocality: C.city, addressRegion: 'Flevoland', addressCountry: 'NL' },
    hasMap: MAP, telephone: C.phone, email: C.email,
    openingHoursSpecification: C.hours.map((h) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: h.days, opens: h.open, closes: h.close })),
    currenciesAccepted: 'EUR', priceRange: '€12,50–€25', knowsLanguage: ['nl', 'en'],
    makesOffer: C.services.map((x) => ({ '@type': 'Offer', price: x.price.toFixed(2), priceCurrency: 'EUR', itemOffered: { '@type': 'Service', name: t.svc[x.id][0], description: t.svc[x.id][1] } })),
  });
}
const faqSchema = (lang) => ld({
  '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: lang,
  mainEntity: P[lang].faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: strip(a) } })),
});
const crumbs = (page, lang, name) => ld({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: [['Fresh Fadez', 'home'], [name, page]].map(([n, p], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: url(p, lang) })),
});

const NAV = [['work', 'n_work'], ['prices', 'n_prices'], ['about', 'n_about'], ['faq', 'n_faq'], ['contact', 'n_contact']];
const bookBtn = (lang, cls) => `<button type="button" class="btn ${cls}" data-open-booking>${P[lang].cta}</button>`;

// Everything around the content: menu, booking popup, footer. Used by every page.
function shell({ page, lang, base, headHtml, hero = '', body }) {
  const t = P[lang], s = S[lang];
  const nav = NAV.map(([p, k]) => `<a href="${to(p, lang, base)}"${p === page ? ' aria-current="page"' : ''}>${t[k]}</a>`).join('');
  const runtime = Object.fromEntries(Object.entries(s).filter(([k]) => /^(ui_|pay_|can_|modal_|svc_|cat_|days|months|dayNames|err_|menu_|price_)/.test(k)));
  return `${headHtml}
<body${hero ? '' : ' class="plain"'} id="${hero ? 'body' : 'top'}">
<a class="skip" href="#main">${t.skip}</a>
<noscript><p class="noscript">${t.noscript} <a href="tel:${C.phone}">${C.phoneLabel}</a>.</p></noscript>
${ICONS}
<div class="topbar" id="topbar">
  <nav class="nav wrap" aria-label="${t.nav}">
    <a class="brand" href="${hero ? '#top' : to('home', lang, base)}" aria-label="${t.home}"><img class="mark" src="${base}images/ff-logo-white.svg" alt="" width="46" height="34"><span class="brand-words"><span class="brand-name">FRESHFADEZ</span></span></a>
    <div class="nav-links">${nav}</div>
    <div class="nav-right">
      ${langSwitch(page ?? 'home', lang, base)}
      <button type="button" class="nav-cta" data-open-booking>${t.cta}</button>
      <button type="button" class="menu-btn" id="menu-btn" aria-expanded="false" aria-controls="menu-sheet" aria-label="${s.menu_open}"><span class="bars"><span class="bar"></span><span class="bar"></span></span></button>
    </div>
  </nav>
  <div class="menu-sheet" id="menu-sheet" hidden>${nav}${bookBtn(lang, 'btn-ice')}</div>
</div>
${hero}
${popup(lang, base)}
<main id="main">
${body}
</main>
<button type="button" class="to-top" id="to-top" aria-label="${t.toTop}" tabindex="-1">${icon('up', 20)}</button>
<div class="mobile-cta" id="mobile-cta"><button type="button" class="btn" id="mobile-cta-btn" tabindex="-1" data-open-booking>${t.cta}</button></div>
${footer(lang, base)}
<script type="application/json" id="ff-data">${json({ lang, base, services: C.services, holidays: HOLIDAYS, t: runtime }).replace(/\n\s*/g, '')}</script>
<script src="${base}js/site.js" defer></script>
${page === 'cancel' ? `<script src="${base}js/cancel.js" defer></script>` : `<script src="${base}js/track.js" defer></script>`}
<!-- chat-demo (hidden; uncomment to show): <script src="${base}chat-demo.js" defer></script> -->
</body>
</html>
`;
}

/* ---------- Sections ---------- */
const roundPhoto = (n, lang, base, sizes, first) => `<img class="round" src="${base}images/work/fade${n}-640.webp" srcset="${base}images/work/fade${n}-360.webp 360w, ${base}images/work/fade${n}-640.webp 640w" sizes="${sizes}" width="640" height="640" alt="${esc(S[lang][`gallery_${n}`])}" ${first ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
const more = (page, label, lang, base) => `<p class="more"><a href="${to(page, lang, base)}">${label}</a></p>`;

const whySection = (lang) => { const t = P[lang]; return `<section class="why wrap" id="why">
    <div class="why-grid">
      <div><h2 class="h2">${t.whyH}</h2><p class="lede">${t.whyP}</p></div>
      <table class="cmp">
        <thead><tr><td></td><th scope="col" class="us">${t.whyUs}</th><th scope="col">${t.whyThem}</th></tr></thead>
        <tbody>${t.why.map(([a, b, c]) => `<tr><th scope="row">${a}</th><td class="us" data-h="${t.whyUs}">${b}</td><td class="them" data-h="${t.whyThem}">${c}</td></tr>`).join('')}</tbody>
      </table>
    </div>
  </section>`; };
const priceList = (lang, h = 'h3') => { const t = P[lang]; return `<ul class="price-list">
      ${C.services.map((x) => `<li class="price-row"><div><${h} class="price-name">${t.svc[x.id][0]}</${h}><p>${t.svc[x.id][1]}</p></div><span class="price-time" data-time-for="${x.id}">${x.duration} min</span><span class="price-amount" data-price-for="${x.id}">${euro(x.price, lang)}</span><button type="button" class="btn btn-ink" data-book="${x.id}" aria-label="${t.bookLabel} ${esc(t.svc[x.id][0].toLowerCase())}">${t.book}</button></li>`).join('\n      ')}
    </ul>
    <p class="price-note" id="fee-note" hidden></p>`; };
const faqList = (lang, base, items, h = 'h3') => `<div>${items.map(([q, a], i) => `<details${i ? '' : ' open'}><summary><${h}>${q}</${h}>${icon('plus', 22)}</summary><p>${fill(a, urls(lang, base))}</p></details>`).join('\n      ')}</div>`;
const facts = (lang) => { const t = P[lang]; return `<dl class="facts">
        <div><dt>${t.loc}</dt><dd>${C.street}<br>${C.postcode} ${C.city}<br><a href="${esc(MAP)}" target="_blank" rel="noopener">${t.route}</a></dd></div>
        <div><dt>${t.hours}</dt><dd><table class="hours">${C.hours.map((h) => `<tr><th scope="row">${h[lang]}</th><td>${h.open}–${h.close}</td></tr>`).join('')}<tr><th scope="row">${t.sun}</th><td>${t.closed}</td></tr></table></dd></div>
        <div><dt>${t.contact}</dt><dd><a href="tel:${C.phone}">${C.phoneLabel}</a><br><a href="mailto:${C.email}">${C.email}</a></dd></div>
        <div><dt>${t.bookings}</dt><dd>${t.only}</dd></div>
      </dl>`; };
const visitSection = (lang, h, p) => `<section class="visit wrap" id="visit">
    <div class="visit-card">
      <div class="visit-copy"><h2 class="h2">${h}</h2><p>${p}</p>${bookBtn(lang, 'btn-white')}</div>
      ${facts(lang)}
    </div>
  </section>`;
const teamLine = (lang, base) => {
  const t = P[lang];
  const row = (b) => `<li>${b.photo ? `<img src="${base}images/${b.photo}" alt="${esc(b.name)}" width="88" height="110" loading="lazy">` : ''}<a href="${esc(b.booking)}" target="_blank" rel="noopener">${t.teamBook.replace('{name}', esc(b.name))}</a></li>`;
  return C.barbers.length ? `<div class="team-line" id="team"><p>${t.team}</p><ul>${C.barbers.map(row).join('')}</ul></div>` : '';
};

// Homepage, straight after the prices: portrait, name and booking link per barber.
const barberSection = (lang, base) => {
  const t = P[lang];
  if (!C.barbers.length) return '';
  const names = new Intl.ListFormat(lang).format(C.barbers.map((b) => b.name));
  const card = (b) => `<li class="barber">${b.photo ? `<img class="barber-pic" src="${base}images/${b.photo}" alt="${esc(b.name)}, barber" width="720" height="900" loading="lazy" decoding="async">` : `<div class="barber-pic empty" aria-hidden="true"><img src="${base}images/ff-logo-white.svg" alt="" width="96" height="72" loading="lazy"></div>`}<h3>${esc(b.name)}</h3><a class="btn btn-ink" href="${esc(b.booking)}" target="_blank" rel="noopener" aria-label="${esc(t.teamBook.replace('{name}', b.name))}">${t.book}</a></li>`;
  return `<section class="barbers wrap" id="barbers">
    <div><h2 class="h2">${t.barbersH}</h2><p class="lede">${t.barbersP.replace('{names}', esc(names))}</p></div>
    <ul class="barber-list">${C.barbers.map(card).join('')}</ul>
  </section>`;
};

/* ---------- Pages ---------- */
function home(lang) {
  const t = P[lang], s = S[lang], base = lang === 'en' ? '../' : './';
  const tick = [1, 2, 3, 4, 5].map((n) => `<span class="ticker-item">${s[`ticker_${n}`]}${icon('scissors', 16)}</span>`).join('').repeat(4);
  const hero = `<header class="book-hero" id="top">
  <picture><source media="(max-width:760px)" srcset="${base}images/hero-phone.webp"><img class="hero-img" src="${base}images/hero-1600.webp" srcset="${base}images/hero-900.webp 900w, ${base}images/hero-1600.webp 1600w, ${base}images/hero-2000.webp 2000w" sizes="100vw" alt="${esc(t.heroAlt)}" width="2000" height="1114" fetchpriority="high"></picture>
  <div class="wrap book-hero-inner"><div class="book-copy">
    <h1>${t.h1}</h1>
    <p class="book-lede">${t.lede}</p>
    <div class="hero-actions">${bookBtn(lang, 'btn-white')}<a class="book-link" href="${to('prices', lang, base)}">${t.see}</a></div>
    <p class="hero-note">${t.note}</p>
  </div></div>
</header>
<div class="ticker" aria-hidden="true"><div class="ticker-track">${tick}</div></div>`;
  const body = `  <section class="prices wrap" id="prices"><h2 class="h2">${t.priceH}</h2><p class="lede">${t.priceP}</p>${priceList(lang)}${more('prices', t.morePrices, lang, base)}</section>

  ${barberSection(lang, base)}

  <section class="work wrap" id="work">
    <div class="work-head"><h2 class="h2">${t.workH}</h2><p class="lede">${t.workP}</p></div>
    <ul class="rounds">${[1, 2, 3, 4].map((n) => `<li><figure>${roundPhoto(n, lang, base, '(max-width:760px) 44vw, 270px')}<figcaption>${s[`gallery_${n}`]}</figcaption></figure></li>`).join('')}</ul>
    ${more('work', t.moreWork, lang, base)}
  </section>

  <section class="how wrap" id="how">
    <h2 class="h2">${t.howH}</h2>
    <ol class="how-list">${t.how.map(([h, p]) => `<li class="how-step"><h3>${h}</h3><p>${p}</p></li>`).join('')}</ol>
  </section>

  <section class="about" id="about">
    <div class="about-inner wrap">
      <img class="about-img" src="${base}images/about.webp" width="760" height="810" loading="lazy" decoding="async" alt="${esc(t.aboutAlt)}">
      <div class="about-copy"><h2 class="h2">${t.aboutH}</h2><p class="body">${t.about[0]}</p><p class="about-sign">${t.sign}</p>${more('about', t.moreAbout, lang, base)}</div>
    </div>
  </section>

  ${whySection(lang)}

  <section class="faq wrap" id="faq"><div class="faq-grid">
    <div><h2 class="h2">${t.faqH}</h2><p class="lede">${fill(t.faqP)}</p>${more('faq', t.moreFaq, lang, base)}</div>
    ${faqList(lang, base, t.faq.slice(0, 4))}
  </div></section>

  ${visitSection(lang, t.visitH, t.visitP)}`;
  return shell({ page: 'home', lang, base, hero, body, headHtml: head({ page: 'home', lang, title: t.title, desc: t.desc, base, extra: `${businessSchema(lang)}<link rel="preconnect" href="https://freshfadez-api.onrender.com" crossorigin>\n<!-- chat-demo (hidden; uncomment to show): <link rel="stylesheet" href="${base}chat-demo.css"> -->\n` }) });
}

function sub({ page, lang, title, desc, name, body, extra = '', robots, base: b }) {
  const base = b ?? (lang === 'en' ? '../' : './');
  return shell({ page, lang, base, body, headHtml: head({ page, lang, title, desc, base, robots, extra: `${page && !PRIVATE.includes(page) ? crumbs(page, lang, name) : ''}${extra}` }) });
}
const intro = (h1, p = '') => `  <header class="page-head wrap"><h1>${h1}</h1>${p ? `<p class="lede">${p}</p>` : ''}</header>`;

const write = (file, html) => { fs.mkdirSync(path.dirname(path.join(OUT, file)), { recursive: true }); fs.writeFileSync(path.join(OUT, file), html); };
for (const lang of ['nl', 'en']) {
  const t = P[lang], s = S[lang], base = lang === 'en' ? '../' : './';
  write(`${FILES.home[lang]}index.html`, home(lang));
  write(FILES.work[lang], sub({ page: 'work', lang, name: t.n_work, title: t.workTitle, desc: t.workDesc, body: `${intro(t.workH1, t.workLede)}
  <div class="styles wrap">${t.styles.map(([n, h, p], i) => `<section class="style">${roundPhoto(n, lang, base, '(max-width:760px) 88vw, 440px', !i)}<div><h2>${h}</h2><p>${p}</p></div></section>`).join('\n  ')}</div>
  ${visitSection(lang, t.workEndH, t.workEndP)}` }));
  write(FILES.prices[lang], sub({ page: 'prices', lang, name: t.n_prices, title: t.pricesTitle, desc: t.pricesDesc, extra: businessSchema(lang), body: `${intro(t.pricesH1, t.pricesLede)}
  <section class="prices sub wrap">${priceList(lang, 'h2')}</section>
  ${visitSection(lang, t.visitH, t.visitP)}` }));
  write(FILES.about[lang], sub({ page: 'about', lang, name: t.n_about, title: t.aboutTitle, desc: t.aboutDesc, body: `  <section class="about first"><div class="about-inner wrap">
    <img class="about-img" src="${base}images/about.webp" width="760" height="810" decoding="async" alt="${esc(t.aboutAlt)}">
    <div class="about-copy"><h1 class="h2">${t.aboutH1}</h1>${t.about.map((p) => `<p class="body">${p}</p>`).join('')}<p class="about-sign">${t.sign}</p>${teamLine(lang, base)}</div>
  </div></section>
  <section class="how wrap"><h2 class="h2">${t.howH}</h2><ol class="how-list">${t.how.map(([h, p]) => `<li class="how-step"><h3>${h}</h3><p>${p}</p></li>`).join('')}</ol></section>
  ${visitSection(lang, t.visitH, t.visitP)}` }));
  write(FILES.faq[lang], sub({ page: 'faq', lang, name: t.n_faq, title: t.faqTitle, desc: t.faqDesc, extra: faqSchema(lang), body: `${intro(t.faqH1, fill(t.faqP))}
  <section class="faq sub wrap">${faqList(lang, base, t.faq, 'h2')}</section>
  ${visitSection(lang, t.visitH, t.visitP)}` }));
  write(FILES.contact[lang], sub({ page: 'contact', lang, name: t.n_contact, title: t.contactTitle, desc: t.contactDesc, extra: businessSchema(lang), body: `${intro(t.contactH1, t.contactLede)}
  <section class="contact wrap"><div class="visit-card">${facts(lang)}<div class="visit-copy"><h2>${t.parkH}</h2><p>${t.parkP}</p>${bookBtn(lang, 'btn-white')}</div></div></section>` }));
  write(FILES.terms[lang], sub({ page: 'terms', lang, name: t.terms, title: t.termsTitle, desc: t.termsDesc, body: `<div class="doc wrap"><h1>${t.terms}</h1><p class="lede">${t.termsLede}</p>${[1, 2, 3, 4, 5].map((n) => `<h2>${s[`pol${n}_title`]}</h2>${termBodies(s, n)}`).join('\n')}</div>` }));
  write(FILES.privacy[lang], sub({ page: 'privacy', lang, name: t.privacy, title: t.privacyTitle, desc: t.privacyDesc, body: `<div class="doc wrap"><h1>${t.privacy}</h1>${fill(t.privacyBody)}<p class="meta">${t.updated}</p></div>` }));
  write(FILES.cancel[lang], sub({ page: 'cancel', lang, title: t.cancelTitle, robots: 'noindex,nofollow', body: `<div class="doc cancel wrap" id="cancel" data-phone="${C.phone}" data-phone-label="${C.phoneLabel}" data-home="${to('home', lang, base) || './'}">
    <h1 id="cancel-h" tabindex="-1">${t.cancelH}</h1>
    <div class="cancel-card" id="cancel-card" hidden><div class="cancel-when" id="cancel-when"></div><div class="cancel-what" id="cancel-what"></div></div>
    <div id="cancel-text" aria-live="polite"><p class="lede">${s.can_loading}</p></div>
    <div id="cancel-actions"></div>
  </div>` }));
}
// Served for any address that doesn't exist, so it uses paths from the root.
write('404.html', sub({ lang: 'nl', title: P.nl.nfTitle, base: '/', robots: 'noindex', body: `<div class="doc wrap"><h1>${P.nl.nfH}</h1><p class="lede">${P.nl.nfP}</p><a class="btn btn-ink" href="/">${P.nl.nfBtn}</a><p>${P.nl.nfAlt}</p></div>` }));
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${Object.keys(FILES).filter((p) => !PRIVATE.includes(p)).flatMap((p) => ['nl', 'en'].map((l) => `  <url><loc>${url(p, l)}</loc><lastmod>${C.updated}</lastmod>${['nl', 'en'].map((a) => `<xhtml:link rel="alternate" hreflang="${a}" href="${url(p, a)}"/>`).join('')}<xhtml:link rel="alternate" hreflang="x-default" href="${url(p, 'nl')}"/></url>`)).join('\n')}
</urlset>
`);

const missing = [['legalName', C.legalName], ['kvk', C.kvk], ['btw', C.btw], ...C.barbers.map((b) => [`photo ${b.name}`, b.photo])].filter(([, v]) => !v).map(([k]) => k);
console.log(`Built ${Object.keys(FILES).length * 2 + 1} pages.${missing.length ? ` Still empty in config.mjs: ${missing.join(', ')}` : ''}`);
