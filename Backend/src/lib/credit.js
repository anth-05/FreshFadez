import Booking from '../models/Booking.js';
import { readCancelRef } from './cancelLink.js';

// After cancelling on time the paid reservation fee is kept for this long, so a new appointment can
// use it. Not used by then: it goes back to the customer (see refundDue in mollie.js).
export const REBOOK_HOURS = 24;

// The life of a fee after cancelling on time (booking.refund.status):
//   pending -> used                        spent on a new booking
//   pending -> processing -> done|failed   going back through Mollie
// Every step out of `pending` is one conditional update, so only one of the two can ever happen.
export const newRefund = (now = new Date()) => ({ status: 'pending', dueAt: new Date(now.getTime() + REBOOK_HOURS * 60 * 60 * 1000) });

// Whether this booking's fee still counts: paid, and not already spent or sent back.
export function feeAvailable(booking) {
  if (booking.payment?.status !== 'paid') return 0;
  return booking.refund && booking.refund.status !== 'pending' ? 0 : booking.payment.amount;
}

export async function creditUsable(ref) {
  const id = readCancelRef(ref);
  return Boolean(id && (await Booking.exists({ _id: id, status: 'cancelled', 'refund.status': 'pending', 'payment.status': 'paid' })));
}

// Spends the fee behind `ref` on a new booking and returns its payment, or null when it is gone.
// Asking again for the same booking gives the same answer.
export async function claimCredit(ref, newBookingId) {
  const id = readCancelRef(ref);
  if (!id) return null;
  const old = await Booking.findOneAndUpdate(
    {
      _id: id,
      status: 'cancelled',
      'payment.status': 'paid',
      $or: [{ 'refund.status': 'pending' }, { 'refund.status': 'used', 'refund.usedBy': newBookingId }],
    },
    { 'refund.status': 'used', 'refund.usedBy': newBookingId, 'refund.at': new Date() },
    { returnDocument: 'after' }
  ).lean();
  return old?.payment ?? null;
}
