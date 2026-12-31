import Booking from '../models/Booking.js';
import { nowInShop } from '../config/businessHours.js';
import { cancelUrl, rebookUrl } from './cancelLink.js';
import { mailEnabled, sendMail } from './mail.js';

const ADDRESS = 'De Waag 8, 8232 DG Lelystad';
const PHONE = '06 86 38 64 17';
// Emails that couldn't be sent are tried again for this long.
const GIVE_UP_AFTER_MS = 48 * 60 * 60 * 1000;

const euro = (n, lang) => (lang === 'en' ? `€${n.toFixed(2)}` : `€ ${n.toFixed(2).replace('.', ',')}`);
const EN_NAMES = { contour: 'Line-up', baard: 'Beard trim', 'knippen-baard': 'Haircut with beard', kids: 'Kids’ cut' };

function when(booking, lang) {
  const day = new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'nl-NL', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${booking.date}T12:00:00Z`));
  return `${day} ${lang === 'en' ? 'at' : 'om'} ${booking.time}`;
}
// Until when the fee can be used for a new appointment.
const until = (b, lang) => when(nowInShop(b.refund.dueAt), lang);
const what = (booking, lang) => booking.services.map((s) => (lang === 'en' && EN_NAMES[s.slug]) || s.name).join(', ');

// Anyone can fill in someone else's address, so only a plain name goes in the greeting, never a link or advert.
const hello = (b) => `${b.lang === 'en' ? 'Hi' : 'Hoi'}${/^[\p{L}\p{M}’' -]+$/u.test(b.firstName) ? ` ${b.firstName}` : ''}`;

// Each email by name: who gets it and what it says.
const MAILS = {
  confirmation(b) {
    const en = b.lang === 'en';
    const paid = b.payment?.status === 'paid' ? b.payment.amount : 0;
    return {
      to: b.email,
      replyTo: process.env.SHOP_EMAIL,
      lang: en ? 'en' : 'nl',
      subject: en ? `Your appointment at Fresh Fadez: ${when(b, 'en')}` : `Je afspraak bij Fresh Fadez: ${when(b, 'nl')}`,
      title: en ? 'Your appointment is confirmed' : 'Je afspraak staat vast',
      intro: en ? `${hello(b)}, see you soon at Fresh Fadez.` : `${hello(b)}, tot snel bij Fresh Fadez.`,
      photo: true,
      highlight: when(b, b.lang),
      rows: [
        [en ? 'Service' : 'Behandeling', what(b, b.lang)],
        [en ? 'Where' : 'Waar', ADDRESS],
        [en ? 'To pay in the shop' : 'Te betalen in de zaak', euro(b.totalPrice, b.lang)],
        ...(paid ? [[en ? 'Booking fee' : 'Reserveringskosten', `${euro(paid, b.lang)} ${en ? 'paid' : 'betaald'}`]] : []),
      ],
      note: en
        ? `Can’t make it? Cancelling is free up to 24 hours before your appointment${paid ? '. You can then use the booking fee for a new appointment, or you get it back' : ''}. Questions? Call ${PHONE}.`
        : `Kun je toch niet? Annuleren is gratis tot 24 uur voor je afspraak${paid ? '. De reserveringskosten gebruik je dan voor een nieuwe afspraak, of je krijgt ze terug' : ''}. Vragen? Bel ${PHONE}.`,
      button: { label: en ? 'Cancel appointment' : 'Afspraak annuleren', url: cancelUrl(b) },
    };
  },

  cancelledCustomer(b) {
    const en = b.lang === 'en';
    const credit = b.refund?.status === 'pending';
    const fee = b.payment?.amount ? euro(b.payment.amount, b.lang) : '';
    const money = credit
      ? en
        ? `Book a new time with the button below before ${until(b, 'en')} and we’ll use the ${fee} booking fee you already paid. You won’t pay it again. If you don’t, we’ll send it back automatically. That can take a few working days.`
        : `Boek je met de knop hieronder een nieuwe tijd vóór ${until(b, 'nl')}, dan gebruiken we de ${fee} reserveringskosten die je al hebt betaald. Je betaalt ze dus niet opnieuw. Doe je dat niet, dan storten we ze automatisch terug. Dat kan een paar werkdagen duren.`
      : b.cancelledLate
        ? en ? `You cancelled within 24 hours of your appointment, so our terms apply. Questions? Call ${PHONE}.` : `Je hebt binnen 24 uur voor je afspraak geannuleerd, dus onze voorwaarden gelden. Vragen? Bel ${PHONE}.`
        : undefined;
    return {
      to: b.email,
      replyTo: process.env.SHOP_EMAIL,
      lang: en ? 'en' : 'nl',
      subject: en ? 'Your appointment at Fresh Fadez is cancelled' : 'Je afspraak bij Fresh Fadez is geannuleerd',
      title: en ? 'Your appointment is cancelled' : 'Je afspraak is geannuleerd',
      intro: en ? `${hello(b)}, this appointment is cancelled. Book a new time whenever you like.` : `${hello(b)}, deze afspraak is geannuleerd. Je kunt altijd een nieuwe tijd boeken.`,
      highlight: when(b, b.lang),
      rows: [[en ? 'Service' : 'Behandeling', what(b, b.lang)], ['Status', en ? 'Cancelled' : 'Geannuleerd']],
      ...(money && { note: money }),
      button: { label: en ? 'Book a new time' : 'Nieuwe tijd boeken', url: rebookUrl(b) },
    };
  },

  // For the barber, always in Dutch.
  cancelledShop(b) {
    const fee = b.payment?.amount ? euro(b.payment.amount, 'nl') : '';
    const money = b.refund?.status === 'pending' ? `De klant kan de ${fee} reserveringskosten tot ${until(b, 'nl')} gebruiken voor een nieuwe afspraak. Daarna gaan ze automatisch terug via Mollie.` : '';
    return {
      to: process.env.SHOP_EMAIL,
      ...(b.email && { replyTo: b.email }),
      lang: 'nl',
      subject: `Geannuleerd: ${b.firstName} ${b.lastName}, ${when(b, 'nl')}`,
      title: 'Een klant heeft geannuleerd',
      intro: 'Het tijdstip is weer vrij voor andere klanten. Je hoeft niets te doen in de agenda.',
      highlight: when(b, 'nl'),
      rows: [
        ['Klant', `${b.firstName} ${b.lastName}`],
        ['Telefoon', b.phone],
        ...(b.email ? [['E-mail', b.email]] : []),
        ['Behandeling', what(b, 'nl')],
        ['Bedrag', euro(b.totalPrice, 'nl')],
      ],
      note: [b.cancelledLate ? 'Let op: dit is binnen 24 uur voor de afspraak. Volgens je voorwaarden mag je het volledige bedrag rekenen. Dat gebeurt niet automatisch.' : 'Op tijd geannuleerd, meer dan 24 uur van tevoren.', money].filter(Boolean).join('\n'),
    };
  },

  refundFailed(b) {
    const fee = euro(b.payment.amount, 'nl');
    return {
      to: process.env.SHOP_EMAIL,
      lang: 'nl',
      subject: `Terugstorten niet gelukt: ${fee} voor ${b.firstName} ${b.lastName}`,
      title: 'Terugstorten is niet gelukt',
      intro: `Het lukt al 2 dagen niet om de ${fee} reserveringskosten automatisch terug te storten. Controleer deze betaling in Mollie en stort het bedrag daar zelf terug.`,
      rows: [['Klant', `${b.firstName} ${b.lastName}`], ['Afspraak was op', when(b, 'nl')], ['Betaling in Mollie', b.payment.molliePaymentId]],
    };
  },
};

const TO_SHOP = ['cancelledShop', 'refundFailed'];
const isDue = (b, name) => {
  if (name === 'confirmation' ? b.status !== 'confirmed' : b.status !== 'cancelled') return false;
  return TO_SHOP.includes(name) || Boolean(b.email);
};

// Sends what a booking still has in `mailsDue`, ticking off each email once it is out. One run per
// booking at a time, so two reports arriving together don't send the same email twice.
const busy = new Set();
export async function deliverMails(bookingId) {
  const id = String(bookingId);
  if (!mailEnabled() || busy.has(id)) return;
  busy.add(id);
  try {
    const { mailsDue = [] } = (await Booking.findById(id).select('mailsDue').lean()) ?? {};
    for (const name of mailsDue) {
      const booking = await Booking.findById(id).lean();
      try {
        if (MAILS[name] && isDue(booking, name)) await sendMail(MAILS[name](booking));
      } catch (err) {
        console.error(`Email "${name}" for booking ${id}: ${err.message}`);
        if (!err.refused) continue;
      }
      await Booking.updateOne({ _id: id }, { $pull: { mailsDue: name } });
    }
  } catch (err) {
    console.error(`Emails for booking ${id}: ${err.message}`);
  } finally {
    busy.delete(id);
  }
}

// Tries emails again that didn't get out, e.g. because Branch's server was down.
export async function deliverDueMails(now = new Date()) {
  if (!mailEnabled()) return;
  const due = await Booking.find({ 'mailsDue.0': { $exists: true }, updatedAt: { $gt: new Date(now.getTime() - GIVE_UP_AFTER_MS) } }).select('_id').limit(50).lean();
  for (const b of due) await deliverMails(b._id);
}
