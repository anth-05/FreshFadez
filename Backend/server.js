import 'dotenv/config';
import { createApp } from './src/app.js';
import { connectDB } from './src/config/db.js';
import Booking from './src/models/Booking.js';
import { backfillBookingSlots } from './src/lib/slots.js';
import { refundDue, syncOpenPayments } from './src/lib/mollie.js';
import { mailEnabled } from './src/lib/mail.js';
import { deliverDueMails } from './src/lib/notify.js';
import { eraseOldCustomerDetails, retentionDays } from './src/lib/privacy.js';

const PORT = process.env.PORT || 4000;

async function main() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set (check your .env file)');
  await connectDB(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  // Indexes must exist before the backfill, so overlapping old bookings are caught, not written.
  await Booking.init();
  const { updated, overlapping } = await backfillBookingSlots();
  if (updated) console.log(`Stored time slots for ${updated} existing booking(s).`);
  for (const b of overlapping) {
    console.warn(`Overlapping booking: ${b.date} ${b.time} (${b._id}). Reschedule it in the portal.`);
  }

  if ((process.env.BARBER_PASSWORD ?? '').length < 12) console.warn('BARBER_PASSWORD is short. Use at least 12 characters: it protects all customer details.');

  const wipe = () =>
    eraseOldCustomerDetails()
      .then((n) => n && console.log(`Wiped customer details from ${n} old booking(s).`))
      .catch((err) => console.error('Wiping old customer details failed', err));
  if (retentionDays()) {
    await wipe();
    setInterval(wipe, 24 * 60 * 60 * 1000).unref();
  }

  const checkPayments = () => syncOpenPayments().catch((err) => console.error('Checking open payments failed', err));
  checkPayments();
  setInterval(checkPayments, 10 * 60 * 1000).unref();

  if (!mailEnabled()) console.warn('Emails are off: set MAIL_URL, MAIL_KEY, SHOP_EMAIL and FRONTEND_URL.');
  const catchUp = () => refundDue().then(() => deliverDueMails()).catch((err) => console.error('Catching up on refunds and emails failed', err));
  catchUp();
  setInterval(catchUp, 10 * 60 * 1000).unref();

  const app = createApp();
  app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
