// Business details. Fill in what is still empty, then run:  node site-src/build.mjs
// Anything empty is left off the website, so nothing half-finished ever shows.
export default {
  site: 'https://freshfadezstudios.nl',
  legalName: '',        // Name as registered with KVK, e.g. 'Fresh Fadez' or 'Fresh Fadez B.V.'
  kvk: '',              // KVK number (8 digits). Required by law on the site.
  btw: '',              // VAT id, e.g. 'NL001234567B01'. Required by law on the site.
  phone: '+31686386417',
  phoneLabel: '06 86 38 64 17',
  email: 'barbersaph@hotmail.com',
  street: 'De Waag 8',
  postcode: '8232 DG',
  city: 'Lelystad',
  // The other barbers in the shop, each with their own Calendly. photo: a portrait (4:5, 720x900 webp) in Frontend/images; without one the logo shows.
  barbers: [
    { name: 'Jonevan', booking: 'https://calendly.com/jonevanmartina/30min', photo: 'barber-jonevan.webp' },
    { name: 'Zahir', booking: 'https://calendly.com/zarracutzz/30-min', photo: 'barber-zahir.webp' },
  ],
  // Keep these the same as Backend/src/scripts/seed.js. The page refreshes them from the booking system.
  services: [
    { id: 'knippen-baard', category: 'knippen', duration: 60, price: 25 },
    { id: 'contour', category: 'contour', duration: 60, price: 12.5 },
    { id: 'baard', category: 'baard', duration: 30, price: 12.5 },
    { id: 'kids', category: 'kids', duration: 60, price: 20 },
  ],
  // Keep these the same as Backend/src/config/businessHours.js.
  hours: [
    { days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday'], nl: 'Ma–Do', en: 'Mon–Thu', open: '11:00', close: '21:00' },
    { days: ['Friday'], nl: 'Vr', en: 'Fri', open: '11:00', close: '20:00' },
    { days: ['Saturday'], nl: 'Za', en: 'Sat', open: '10:00', close: '14:00' },
  ],
  updated: '2026-12-31',
};
