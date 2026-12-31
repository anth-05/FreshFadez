import { Router } from 'express';
import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { ApiError } from '../middleware/errors.js';
import { adminAuth } from '../middleware/adminAuth.js';
import { BOOKABLE_DAYS_AHEAD } from '../config/businessHours.js';
import { createBooking, parseCustomer } from '../lib/newBooking.js';
import { mailEnabled } from '../lib/mail.js';
import { deliverMails } from '../lib/notify.js';
import { claimCredit, creditUsable } from '../lib/credit.js';
import { bookingFee, createBookingPayment, openCheckoutUrl, paymentsEnabled, syncPayment } from '../lib/mollie.js';

const router = Router();

// What the website gets back after booking: enough to confirm it, without repeating the customer's
// name, email, phone number or notes.
function publicBooking(booking) {
  const b = booking.toJSON();
  const keep = ['_id', 'status', 'date', 'time', 'length', 'end', 'slots', 'services', 'totalPrice', 'totalDuration', 'policyAcceptedAt', 'payment'];
  return Object.fromEntries(keep.filter((k) => b[k] !== undefined).map((k) => [k, b[k]]));
}

// The fee of an earlier, cancelled appointment was sent back (or used) in the meantime. The website
// explains it and lets the customer pay as usual.
const creditGone = () => new ApiError(409, 'The earlier booking fee is no longer available', { credit: 'gone' });

// Books with the fee paid for an earlier appointment, so nothing has to be paid again.
async function payWithCredit(req, res, booking) {
  const payment = await claimCredit(req.body.creditRef, booking._id);
  if (!payment) {
    // Never send someone to a payment they weren't told about.
    await Booking.updateOne({ _id: booking._id, payment: { $exists: false } }, { status: 'cancelled', cancelledAt: new Date() });
    throw creditGone();
  }
  const { molliePaymentId, amount, paidAt } = payment;
  await Booking.updateOne(
    { _id: booking._id, payment: { $exists: false } },
    { payment: { molliePaymentId, amount, paidAt, status: 'paid' }, ...(mailEnabled() && { mailsDue: ['confirmation'] }) }
  );
  deliverMails(booking._id);
  res.status(201).json(publicBooking(await Booking.findById(booking._id)));
}

// Takes the customer to Mollie for the reservation fee, or straight to "confirmed" without payments.
// Works for a new booking and for one whose answer never reached the customer.
async function answer(req, res, booking) {
  if (!paymentsEnabled()) return res.status(201).json(publicBooking(booking));
  if (booking.payment) {
    const checkoutUrl = booking.payment.status === 'open' ? await openCheckoutUrl(booking.payment.molliePaymentId) : undefined;
    return res.status(201).json({ ...publicBooking(booking), checkoutUrl });
  }

  if (req.body.creditRef !== undefined) return payWithCredit(req, res, booking);

  // The booking holds its slot while the customer pays the reservation fee at Mollie.
  const redirectBase = process.env.FRONTEND_URL || req.get('origin');
  let payment;
  try {
    if (!redirectBase) throw new Error('FRONTEND_URL is not set');
    payment = await createBookingPayment(booking, { redirectBase, locale: req.body.lang });
    if (!payment.checkoutUrl) throw new Error('Mollie gave no checkout link');
  } catch (err) {
    console.error(err);
    await Booking.updateOne({ _id: booking._id }, { status: 'cancelled', cancelledAt: new Date() });
    throw new ApiError(502, 'The payment could not be started, please try again');
  }
  // Only if Mollie's own report wasn't faster: that one knows the latest status.
  await Booking.updateOne(
    { _id: booking._id, payment: { $exists: false } },
    { payment: { molliePaymentId: payment.id, status: payment.status, amount: bookingFee() } }
  );
  const saved = await Booking.findById(booking._id);
  res.status(201).json({ ...publicBooking(saved), checkoutUrl: payment.checkoutUrl });
}

// The booking made by an earlier, identical attempt, unless its payment has failed since.
async function earlierAttempt(requestId) {
  if (!requestId) return null;
  const booking = await Booking.findOne({ requestId, status: 'confirmed' });
  if (!booking?.payment || booking.payment.status === 'paid' || !paymentsEnabled()) return booking;
  const synced = await syncPayment(booking.payment.molliePaymentId);
  return synced.status === 'confirmed' ? synced : null;
}

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { date, time, serviceSlugs, acceptedPolicy, requestId } = req.body ?? {};
    // A field people can't see on the form; only spam bots fill it in.
    if (req.body?.website) throw new ApiError(400, 'Booking refused');
    const customer = parseCustomer(req.body);
    if (acceptedPolicy !== true) throw new ApiError(400, 'You have to agree with the policy & terms to book');
    if (requestId !== undefined && !(typeof requestId === 'string' && /^[\w-]{16,64}$/.test(requestId))) {
      throw new ApiError(400, 'Invalid requestId');
    }

    const earlier = await earlierAttempt(requestId);
    if (earlier) return answer(req, res, earlier);
    if (req.body.creditRef !== undefined && paymentsEnabled() && !(await creditUsable(req.body.creditRef))) throw creditGone();
    let booking;
    try {
      booking = await createBooking({
        customer,
        serviceSlugs,
        date,
        time,
        maxDaysAhead: BOOKABLE_DAYS_AHEAD,
        extra: {
          policyAcceptedAt: new Date(),
          lang: req.body.lang === 'en' ? 'en' : 'nl',
          ...(requestId && { requestId }),
          // With a fee to pay, the confirmation goes out once that is paid (see syncPayment).
          ...(!paymentsEnabled() && mailEnabled() && { mailsDue: ['confirmation'] }),
        },
      });
    } catch (err) {
      // Sent twice at the same moment: the "other" booking in the way is this customer's own.
      const own = err.status === 409 ? await earlierAttempt(requestId) : null;
      if (!own) throw err;
      booking = own;
    }
    if (booking.mailsDue?.length) deliverMails(booking._id);
    return answer(req, res, booking);
  })
);

router.use(adminAuth);

router.param('id', (req, res, next, id) => next(mongoose.isValidObjectId(id) ? undefined : new ApiError(404, 'Booking not found')));

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { date, status } = req.query;
    const filter = {};
    // Text only: an object here (?status[$ne]=x) would be run as a database query.
    if ([date, status].some((v) => v !== undefined && typeof v !== 'string')) throw new ApiError(400, 'Invalid filter');
    if (date) filter.date = date;
    if (status) filter.status = status;
    const bookings = await Booking.find(filter).sort({ date: 1, time: 1 }).lean();
    res.json(bookings);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const booking = await Booking.findById(req.params.id).lean();
    if (!booking) throw new ApiError(404, 'Booking not found');
    res.json(booking);
  })
);

router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const { status } = req.body ?? {};
    if (!['confirmed', 'cancelled'].includes(status)) {
      throw new ApiError(400, 'status must be "confirmed" or "cancelled"');
    }
    let booking;
    try {
      booking = await Booking.findByIdAndUpdate(
        req.params.id,
        status === 'cancelled' ? { status, cancelledAt: new Date() } : { status, $unset: { cancelledAt: 1, cancelledBy: 1, cancelledLate: 1 } },
        { returnDocument: 'after' }
      );
    } catch (err) {
      if (err.code === 11000) throw new ApiError(409, 'That time is already taken by another booking');
      throw err;
    }
    if (!booking) throw new ApiError(404, 'Booking not found');
    res.json(booking);
  })
);

export default router;
