import { Router } from 'express';
import Booking from '../models/Booking.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { ApiError } from '../middleware/errors.js';
import { addDays, nowInShop } from '../config/businessHours.js';
import { hasStarted } from '../lib/slots.js';
import { readCancelRef } from '../lib/cancelLink.js';
import { mailEnabled } from '../lib/mail.js';
import { deliverMails } from '../lib/notify.js';
import { paymentsEnabled } from '../lib/mollie.js';
import { feeAvailable, newRefund } from '../lib/credit.js';

const router = Router();

// Free of charge up to 24 hours before the appointment, by the clock in the shop.
export function isLate(booking, now = nowInShop()) {
  return `${booking.date}T${booking.time}` < `${addDays(now.date, 1)}T${now.time}`;
}

async function findByRef(ref) {
  const id = readCancelRef(ref);
  const booking = id && (await Booking.findById(id).lean());
  if (!booking) throw new ApiError(404, 'Booking not found');
  return booking;
}

// What the cancel page shows. No name, phone number or email: the link could have been forwarded.
function view(b) {
  const state = b.status === 'cancelled' ? 'cancelled' : hasStarted(b.date, b.time) ? 'over' : isLate(b) ? 'late' : 'free';
  return {
    state,
    date: b.date,
    time: b.time,
    services: b.services.map((s) => ({ slug: s.slug, name: s.name })),
    totalPrice: b.totalPrice,
    fee: b.payment?.status === 'paid' ? b.payment.amount : 0,
    // Before cancelling: whether the fee can be used again or comes back. After: what became of it.
    refund: state === 'cancelled' ? (b.refund?.status ?? null) : state === 'free' && feeAvailable(b) && paymentsEnabled() ? 'pending' : null,
    ...(state === 'cancelled' && b.refund?.status === 'pending' && { until: nowInShop(b.refund.dueAt) }),
  };
}

// Opening the link only looks; mail programs open links by themselves to check them.
router.post(
  '/view',
  asyncHandler(async (req, res) => {
    res.json(view(await findByRef(req.body?.ref)));
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const booking = await findByRef(req.body?.ref);
    const current = view(booking);
    // Clicked twice, or cancelled by the shop meanwhile: it is what the customer wanted.
    if (current.state === 'cancelled') return res.json(current);
    if (current.state === 'over') throw new ApiError(400, 'This appointment has already started or passed');
    // The page said "free" but the 24 hours started meanwhile: show the new situation first.
    if (current.state === 'late' && req.body.acceptLate !== true) throw new ApiError(409, 'Less than 24 hours left', current);

    // Only as the customer saw it: the barber may be moving this appointment right now.
    const updated = await Booking.findOneAndUpdate(
      { _id: booking._id, status: 'confirmed', date: booking.date, time: booking.time },
      {
        status: 'cancelled',
        cancelledAt: new Date(),
        cancelledBy: 'customer',
        cancelledLate: current.state === 'late',
        ...(current.refund && { refund: newRefund() }),
        ...(mailEnabled() && { mailsDue: ['cancelledShop', 'cancelledCustomer'] }),
      },
      { returnDocument: 'after' }
    ).lean();
    if (!updated) {
      const now = view(await findByRef(req.body.ref));
      if (now.state === 'cancelled') return res.json(now);
      throw new ApiError(409, 'This booking changed in the meantime', now);
    }
    res.json(view(updated));

    // The customer doesn't have to wait for these; server.js tries again if one fails.
    await deliverMails(updated._id);
  })
);

export default router;
