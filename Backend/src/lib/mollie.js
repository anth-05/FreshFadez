import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import { ApiError } from '../middleware/errors.js';

const MOLLIE_API = 'https://api.mollie.com/v2';

// Online bookings only ask for a payment when a Mollie key is configured; without one
// (local development, tests) a booking is confirmed straight away as before.
export function paymentsEnabled() {
  return Boolean(process.env.MOLLIE_API_KEY);
}

// The reservation fee paid online; the appointment itself is paid in the shop.
export function bookingFee() {
  const fee = Number(process.env.BOOKING_FEE ?? '1.50');
  return Number.isFinite(fee) && fee > 0 ? Math.round(fee * 100) / 100 : 1.5;
}

async function mollie(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${MOLLIE_API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.MOLLIE_API_KEY}`,
      ...(body && { 'Content-Type': 'application/json' }),
    },
    body: body && JSON.stringify(body),
    // Don't keep a customer waiting on a payment service that doesn't answer.
    signal: AbortSignal.timeout(15_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`Mollie ${method} ${path} failed: ${res.status} ${data.detail ?? ''}`.trim());
    err.mollieStatus = res.status;
    throw err;
  }
  return data;
}

// Starts the reservation-fee payment for a booking and returns Mollie's checkout link.
// Mollie can only reach a public webhook, so locally the status is read when the customer returns.
export async function createBookingPayment(booking, { redirectBase, locale = 'nl' }) {
  const webhookBase = process.env.API_PUBLIC_URL;
  const payment = await mollie('/payments', {
    method: 'POST',
    body: {
      amount: { currency: 'EUR', value: bookingFee().toFixed(2) },
      description: `Fresh Fadez reservering ${booking.date} ${booking.time}`,
      redirectUrl: `${redirectBase.replace(/\/$/, '')}/${locale === 'en' ? 'en/' : ''}?booking=${booking._id}`,
      ...(webhookBase && { webhookUrl: `${webhookBase.replace(/\/$/, '')}/api/payments/webhook` }),
      locale: locale === 'en' ? 'en_US' : 'nl_NL',
      metadata: { bookingId: String(booking._id) },
    },
  });
  return { id: payment.id, status: payment.status, checkoutUrl: payment._links?.checkout?.href };
}

// The checkout link of a payment that was started earlier and is still open.
export async function openCheckoutUrl(paymentId) {
  const payment = await mollie(`/payments/${encodeURIComponent(paymentId)}`);
  return payment.status === 'open' ? payment._links?.checkout?.href : undefined;
}

const FAILED = ['canceled', 'expired', 'failed'];

// Reads a payment's current status from Mollie (never from the webhook body) and applies it:
// a paid fee keeps the booking, a failed one cancels it so the slot opens up again.
export async function syncPayment(paymentId) {
  const payment = await mollie(`/payments/${encodeURIComponent(paymentId)}`);
  let booking = await Booking.findOne({ 'payment.molliePaymentId': payment.id });
  // Mollie can report back before we have stored the payment; the booking id we sent along finds it.
  const bookingId = payment.metadata?.bookingId;
  if (!booking && mongoose.isValidObjectId(bookingId)) {
    booking = await Booking.findOneAndUpdate(
      { _id: bookingId, payment: { $exists: false } },
      { payment: { molliePaymentId: payment.id, status: 'open', amount: bookingFee() } },
      { returnDocument: 'after' }
    );
  }
  if (!booking) throw new ApiError(404, 'No booking for this payment');
  if (booking.payment.status === payment.status) return booking;

  booking.payment.status = payment.status;
  if (payment.status === 'paid') booking.payment.paidAt = new Date(payment.paidAt ?? Date.now());
  if (FAILED.includes(payment.status) && booking.status === 'confirmed') {
    booking.status = 'cancelled';
    booking.cancelledAt = new Date();
  }
  await booking.save();
  return booking;
}

// Safety net for missed reports from Mollie: without it an abandoned payment could keep a time
// occupied for good. Checks payments that have been open for over 20 minutes.
export async function syncOpenPayments(now = new Date()) {
  if (!paymentsEnabled()) return 0;
  const stale = await Booking.find({
    status: 'confirmed',
    'payment.status': { $in: ['open', 'pending', 'authorized'] },
    createdAt: { $lt: new Date(now.getTime() - 20 * 60 * 1000) },
  }).limit(50);
  for (const b of stale) {
    try {
      await syncPayment(b.payment.molliePaymentId);
    } catch (err) {
      console.error(`Could not check payment ${b.payment.molliePaymentId}: ${err.message}`);
    }
  }
  return stale.length;
}
