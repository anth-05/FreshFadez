import Booking from '../models/Booking.js';
import { addDays, nowInShop } from '../config/businessHours.js';

// Wiping keeps the appointment itself (date, service, price) for the books, without saying whose it was.
export const ERASED = { firstName: 'Klant', lastName: '(gewist)', email: '', phone: '-', notes: '' };

export function eraseUpdate(now = new Date()) {
  return { $set: { ...ERASED, erasedAt: now }, $unset: { policyAcceptedAt: 1 } };
}

// How many days after the appointment customer details are wiped automatically. 0 = never.
export function retentionDays() {
  const days = Number(process.env.DATA_RETENTION_DAYS);
  return Number.isInteger(days) && days >= 30 ? days : 0;
}

export async function eraseOldCustomerDetails() {
  const days = retentionDays();
  if (!days) return 0;
  const before = addDays(nowInShop().date, -days);
  const { modifiedCount } = await Booking.updateMany({ date: { $lt: before }, erasedAt: { $exists: false } }, eraseUpdate());
  return modifiedCount;
}
