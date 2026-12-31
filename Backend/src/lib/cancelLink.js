import crypto from 'node:crypto';
import mongoose from 'mongoose';

// The private cancel link from the confirmation email: booking id + signature. Nothing is stored; only
// this server can make the signature. Changing SESSION_SECRET makes every link sent so far stop working.
function signature(id) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error('SESSION_SECRET is not set');
  return crypto.createHmac('sha256', secret).update(`cancel-booking\n${id}`).digest('base64url');
}

export function cancelRef(bookingId) {
  return `${bookingId}.${signature(String(bookingId))}`;
}

// The booking id in a reference, or null when it isn't one of ours.
export function readCancelRef(ref) {
  if (typeof ref !== 'string' || ref.length > 100) return null;
  const [id, sig, ...rest] = ref.split('.');
  if (rest.length || !sig || !mongoose.isValidObjectId(id)) return null;
  const expected = Buffer.from(signature(id));
  const given = Buffer.from(sig);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given) ? id : null;
}

// Back to the website to book again with the fee that was already paid.
export function rebookUrl(booking) {
  const base = (process.env.FRONTEND_URL ?? '').replace(/\/$/, '');
  return `${base}/${booking.lang === 'en' ? 'en/' : ''}${booking.refund?.status === 'pending' ? `#opnieuw=${cancelRef(booking._id)}` : ''}`;
}

// After the # so the reference never ends up in server logs or statistics.
export function cancelUrl(booking) {
  const base = (process.env.FRONTEND_URL ?? '').replace(/\/$/, '');
  return `${base}/${booking.lang === 'en' ? 'en/cancel.html' : 'annuleren.html'}#${cancelRef(booking._id)}`;
}
