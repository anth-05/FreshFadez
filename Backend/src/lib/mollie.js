import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import { ApiError } from '../middleware/errors.js';
import { mailEnabled } from './mail.js';
import { deliverMails } from './notify.js';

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

async function mollie(path, { method = 'GET', body, idempotencyKey } = {}) {
  const res = await fetch(`${MOLLIE_API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.MOLLIE_API_KEY}`,
      ...(body && { 'Content-Type': 'application/json' }),
      ...(idempotencyKey && { 'Idempotency-Key': idempotencyKey }),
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

// Gives the reservation fee back. Looks at Mollie first, so trying again never pays back twice.
export async function refundFee(booking) {
  const path = `/payments/${encodeURIComponent(booking.payment.molliePaymentId)}/refunds`;
  const { _embedded } = await mollie(path);
  const earlier = (_embedded?.refunds ?? []).some((r) => !['failed', 'canceled'].includes(r.status));
  if (!earlier) {
    await mollie(path, {
      method: 'POST',
      idempotencyKey: `cancel-${booking._id}`,
      body: {
        amount: { currency: 'EUR', value: booking.payment.amount.toFixed(2) },
        description: `Fresh Fadez geannuleerd ${booking.date} ${booking.time}`,
      },
    });
  }
}

const RETRY_AFTER_MS = 10 * 60 * 1000;
const GIVE_UP_AFTER_MS = 48 * 60 * 60 * 1000;

// Sends back the fees that weren't used for a new appointment in time. Each one is claimed first
// (`processing`): from then on it can't be spent any more, also when Mollie's answer gets lost.
export async function refundDue(now = new Date()) {
  if (!paymentsEnabled()) return;
  const waiting = await Booking.find({
    status: 'cancelled',
    $or: [
      { 'refund.status': 'pending', 'refund.dueAt': { $lte: now } },
      { 'refund.status': 'processing', 'refund.at': { $lte: new Date(now.getTime() - RETRY_AFTER_MS) } },
    ],
  }).limit(50).lean();
  for (const b of waiting) {
    const startedAt = b.refund.startedAt ?? now;
    const claimed = await Booking.findOneAndUpdate(
      { _id: b._id, status: 'cancelled', 'refund.status': b.refund.status },
      { 'refund.status': 'processing', 'refund.startedAt': startedAt, 'refund.at': now },
      { returnDocument: 'after' }
    ).lean();
    if (!claimed) continue;
    try {
      await refundFee(claimed);
      await Booking.updateOne({ _id: b._id }, { 'refund.status': 'done', 'refund.at': now });
    } catch (err) {
      console.error(`Refund for booking ${b._id}: ${err.message}`);
      // Keeps failing: stop and ask the shop to look at it in Mollie.
      if (now - startedAt >= GIVE_UP_AFTER_MS) {
        await Booking.updateOne({ _id: b._id }, { $set: { 'refund.status': 'failed', 'refund.at': now }, ...(mailEnabled() && { $addToSet: { mailsDue: 'refundFailed' } }) });
      }
    }
  }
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

  const paid = payment.status === 'paid';
  const confirm = paid && booking.status === 'confirmed' && mailEnabled();
  // Only if nobody else handled this change yet: Mollie's report and the returning customer often
  // arrive together, and the confirmation email may only go out once.
  const updated = await Booking.findOneAndUpdate(
    { _id: booking._id, status: booking.status, 'payment.status': booking.payment.status },
    {
      $set: {
        'payment.status': payment.status,
        ...(paid && { 'payment.paidAt': new Date(payment.paidAt ?? Date.now()) }),
        ...(FAILED.includes(payment.status) && booking.status === 'confirmed' && { status: 'cancelled', cancelledAt: new Date() }),
      },
      ...(confirm && { $addToSet: { mailsDue: 'confirmation' } }),
    },
    { returnDocument: 'after' }
  );
  if (!updated) return Booking.findById(booking._id);
  if (confirm) deliverMails(updated._id);
  return updated;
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
