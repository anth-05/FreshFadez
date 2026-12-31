import { test, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import Service from '../src/models/Service.js';
import Booking from '../src/models/Booking.js';
import { addDays, nowInShop } from '../src/config/businessHours.js';
import { placement } from '../src/lib/slots.js';
import { cancelRef } from '../src/lib/cancelLink.js';
import { deliverDueMails } from '../src/lib/notify.js';
import { refundDue } from '../src/lib/mollie.js';
import { isLate } from '../src/routes/cancel.js';
import { startTestServer, stopTestServer, resetDB } from './helpers/testServer.js';

let app, mails, mailStatus, payments, refunds, refundStatus;
const realFetch = globalThis.fetch;
const ENV = { MAIL_URL: 'https://mail.test/api/mail/freshfadez', MAIL_KEY: 'secret-mail-key', SHOP_EMAIL: 'shop@example.com', FRONTEND_URL: 'https://site.test' };

// Stands in for Branch's mail route and for Mollie.
function fakeFetch(url, opts = {}) {
  const json = (status, body) => Promise.resolve(new Response(JSON.stringify(body), { status }));
  const u = new URL(url);
  const body = opts.body && JSON.parse(opts.body);
  if (u.host === 'mail.test') {
    assert.equal(opts.headers.Authorization, 'Bearer secret-mail-key');
    if (mailStatus === 200) mails.push(body);
    return json(mailStatus, {});
  }
  const refund = u.pathname.match(/^\/v2\/payments\/(.+)\/refunds$/);
  if (refund && opts.method === 'POST') {
    if (refundStatus !== 201) return json(refundStatus, { detail: 'no balance' });
    refunds.push({ payment: refund[1], status: 'pending', ...body });
    return json(201, refunds.at(-1));
  }
  if (refund) return json(200, { _embedded: { refunds: refunds.filter((r) => r.payment === refund[1]) } });
  if (opts.method === 'POST') {
    const id = `tr_${Object.keys(payments).length + 1}`;
    payments[id] = { id, status: 'open', _links: { checkout: { href: 'https://mollie.test/x' } } };
    return json(201, payments[id]);
  }
  return json(200, payments[u.pathname.split('/').pop()]);
}

before(async () => { app = await startTestServer(); });
after(stopTestServer);
beforeEach(async () => {
  await resetDB();
  mails = []; mailStatus = 200; payments = {}; refunds = []; refundStatus = 201;
  Object.assign(process.env, ENV);
  globalThis.fetch = fakeFetch;
  await Service.create({ slug: 'contour', name: 'Contour', category: 'contour', duration: 60, price: 12.5 });
});
afterEach(() => {
  globalThis.fetch = realFetch;
  for (const k of [...Object.keys(ENV), 'MOLLIE_API_KEY']) delete process.env[k];
});

async function until(check) {
  for (let i = 0; i < 100; i++) {
    if (await check()) return;
    await new Promise((r) => setTimeout(r, 10));
  }
  assert.fail('waited too long');
}
const inHours = (h) => new Date(Date.now() + h * 3600_000);
const quiet = () => new Promise((r) => setTimeout(r, 80));
const mailTo = (to) => mails.filter((m) => m.to === to);
const cancel = (ref, extra) => request(app).post('/api/cancel').send({ ref, ...extra });
const view = (ref) => request(app).post('/api/cancel/view').send({ ref });

// A day the shop is open, at least two days away.
function openDay() {
  let d = addDays(nowInShop().date, 2);
  while (new Date(`${d}T00:00:00Z`).getUTCDay() === 0) d = addDays(d, 1);
  return d;
}
const payload = (extra = {}) => ({ firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com', phone: '0612345678', acceptedPolicy: true, serviceSlugs: ['contour'], date: openDay(), time: '11:00', lang: 'nl', ...extra });

// Straight into the database, so it can be at any hour (also tomorrow or today).
async function stored({ hours = 72, paid = false, ...extra } = {}) {
  const at = nowInShop(new Date(Date.now() + hours * 3600_000));
  return Booking.create({
    firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com', phone: '0612345678', totalPrice: 12.5, totalDuration: 60,
    services: [{ slug: 'contour', name: 'Contour', price: 12.5, duration: 60 }], ...placement(at.date, at.time, 60),
    ...(paid && { payment: { molliePaymentId: 'tr_paid', status: 'paid', amount: 1.5 } }), ...extra,
  });
}

test('booking without a fee sends one confirmation with a working cancel link', async () => {
  const requestId = 'a'.repeat(32);
  await request(app).post('/api/bookings').send(payload({ requestId }));
  await until(() => mails.length);
  await request(app).post('/api/bookings').send(payload({ requestId })); // the same attempt again
  await quiet();
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'jane@example.com');
  assert.equal(mails[0].replyTo, 'shop@example.com');
  assert.match(mails[0].button.url, /^https:\/\/site\.test\/annuleren\.html#/);
  const res = await view(mails[0].button.url.split('#')[1]);
  assert.equal(res.body.state, 'free');
  assert.ok(!/jane|doe|0612/i.test(JSON.stringify(res.body)), 'no personal details');
});

test('with a fee, the confirmation goes out once, and only after paying', async () => {
  process.env.MOLLIE_API_KEY = 'test_key';
  const res = await request(app).post('/api/bookings').send(payload({ lang: 'en' }));
  await quiet();
  assert.equal(mails.length, 0);
  const id = res.body.payment.molliePaymentId;
  payments[id].status = 'paid';
  await Promise.all([
    request(app).post('/api/payments/webhook').type('form').send({ id }),
    request(app).get(`/api/payments/bookings/${res.body._id}`),
    request(app).post('/api/payments/webhook').type('form').send({ id }),
  ]);
  await until(() => mails.length);
  await quiet();
  assert.equal(mails.length, 1);
  assert.equal(mails[0].lang, 'en');
  assert.match(mails[0].button.url, /\/en\/cancel\.html#/);
});

test('no confirmation when the payment fails', async () => {
  process.env.MOLLIE_API_KEY = 'test_key';
  const res = await request(app).post('/api/bookings').send(payload());
  const id = res.body.payment.molliePaymentId;
  payments[id].status = 'expired';
  await request(app).post('/api/payments/webhook').type('form').send({ id });
  await quiet();
  assert.equal(mails.length, 0);
});

test('cancelling on time frees the slot, emails shop and customer and refunds the fee once, a day later', async () => {
  process.env.MOLLIE_API_KEY = 'test_key';
  const b = await stored({ paid: true, date: openDay(), time: '11:00', slots: ['11:00', '11:15', '11:30', '11:45'] });
  const ref = cancelRef(b._id);
  assert.deepEqual([(await view(ref)).body.state, (await view(ref)).body.refund], ['free', 'pending']);
  const results = await Promise.all([cancel(ref), cancel(ref), cancel(ref)]);
  assert.deepEqual(results.map((r) => r.status), [200, 200, 200]);
  await until(() => mails.length === 2);
  await quiet();
  assert.equal(mails.length, 2);
  await refundDue(inHours(23.9));
  assert.equal(refunds.length, 0);
  await Promise.all([refundDue(inHours(24.1)), refundDue(inHours(24.1))]);
  await refundDue(inHours(30));
  assert.deepEqual(refunds.map((r) => r.amount), [{ currency: 'EUR', value: '1.50' }]);
  const [shop] = mailTo('shop@example.com');
  assert.match(shop.subject, /^Geannuleerd: Jane Doe/);
  assert.match(shop.note, /nieuwe afspraak/);
  assert.match(mailTo('jane@example.com')[0].note, /€ 1,50/);
  const saved = await Booking.findById(b._id).lean();
  assert.deepEqual([saved.status, saved.cancelledBy, saved.cancelledLate, saved.refund.status, saved.mailsDue.length], ['cancelled', 'customer', false, 'done', 0]);
  delete process.env.MOLLIE_API_KEY;
  assert.equal((await request(app).post('/api/bookings').send(payload({ email: 'next@example.com' }))).status, 201);
});

test('within 24 hours it asks first, keeps the fee and tells the shop', async () => {
  process.env.MOLLIE_API_KEY = 'test_key';
  const b = await stored({ hours: 20, paid: true });
  const ref = cancelRef(b._id);
  const first = await cancel(ref);
  assert.equal(first.status, 409);
  assert.equal(first.body.details.state, 'late');
  assert.equal((await Booking.findById(b._id)).status, 'confirmed');
  assert.equal((await cancel(ref, { acceptLate: true })).status, 200);
  await until(() => mails.length === 2);
  assert.equal(refunds.length, 0);
  assert.match(mailTo('shop@example.com')[0].note, /binnen 24 uur/);
});

test('the 24-hour border', () => {
  const now = { date: '2027-01-04', time: '11:00' };
  assert.equal(isLate({ date: '2027-01-05', time: '11:00' }, now), false);
  assert.equal(isLate({ date: '2027-01-05', time: '10:59' }, now), true);
  assert.equal(isLate({ date: '2027-01-04', time: '20:00' }, now), true);
});

test('an appointment that has started or was made up cannot be cancelled', async () => {
  const b = await stored({ hours: -1 });
  assert.equal((await cancel(cancelRef(b._id), { acceptLate: true })).status, 400);
  const [id, sig] = cancelRef(b._id).split('.');
  const other = await stored({ hours: 90 });
  for (const ref of [undefined, '', id, `${id}.`, `${id}.${sig}x`, `${other._id}.${sig}`, { $ne: 1 }, [id, sig]]) {
    assert.equal((await view(ref)).status, 404);
    assert.equal((await cancel(ref)).status, 404);
  }
  assert.equal(mails.length, 0);
});

test('an email that fails is sent later; a refused one is dropped', async () => {
  const b = await stored();
  mailStatus = 502;
  await cancel(cancelRef(b._id));
  await quiet();
  assert.equal((await Booking.findById(b._id)).mailsDue.length, 2);
  mailStatus = 200;
  await deliverDueMails();
  await deliverDueMails();
  assert.equal(mails.length, 2);

  const c = await stored({ hours: 80 });
  mailStatus = 400;
  await cancel(cancelRef(c._id));
  await until(async () => (await Booking.findById(c._id)).mailsDue.length === 0);
});

test('a refund that fails is tried again but never paid twice, and the shop hears if it keeps failing', async () => {
  process.env.MOLLIE_API_KEY = 'test_key';
  const state = async (b) => (await Booking.findById(b._id)).refund.status;
  const b = await stored({ paid: true });
  await cancel(cancelRef(b._id));
  refundStatus = 422;
  await refundDue(inHours(25));
  assert.equal(await state(b), 'processing');
  refundStatus = 201;
  await refundDue(inHours(26));
  assert.equal(await state(b), 'done');
  await Booking.updateOne({ _id: b._id }, { 'refund.status': 'processing' }); // as if our own note got lost
  await refundDue(inHours(27));
  assert.equal(refunds.length, 1);

  const c = await stored({ hours: 80, paid: true, payment: { molliePaymentId: 'tr_other', status: 'paid', amount: 1.5 } });
  await cancel(cancelRef(c._id));
  await until(() => mails.length === 4);
  refundStatus = 422;
  await refundDue(inHours(25));
  await refundDue(inHours(74));
  assert.equal(await state(c), 'failed');
  await deliverDueMails();
  assert.match(mails.at(-1).subject, /^Terugstorten niet gelukt/);
});

// Cancels a paid appointment on time and returns the reference its fee can be used with.
async function cancelled(extra) {
  process.env.MOLLIE_API_KEY = 'test_key';
  const b = await stored({ paid: true, ...extra });
  const ref = cancelRef(b._id);
  assert.equal((await cancel(ref)).body.refund, 'pending');
  await until(() => mails.length >= 2);
  return { b, ref };
}
const book = (extra) => request(app).post('/api/bookings').send(payload(extra));

test('a new appointment uses the fee already paid: no payment, no refund, one confirmation', async () => {
  const { b, ref } = await cancelled();
  assert.equal(mailTo('jane@example.com')[0].button.url, `https://site.test/#opnieuw=${ref}`);
  assert.match((await view(ref)).body.until.time, /^\d\d:\d\d$/);
  const requestId = 'b'.repeat(32);
  const results = await Promise.all([1, 2, 3].map(() => book({ creditRef: ref, requestId })));
  assert.deepEqual(results.map((r) => r.status), [201, 201, 201]);
  assert.equal(new Set(results.map((r) => r.body._id)).size, 1);
  assert.ok(results.every((r) => !r.body.checkoutUrl));
  assert.equal(Object.keys(payments).length, 0);
  await quiet();
  assert.equal(mails.filter((m) => /staat vast/.test(m.title)).length, 1);
  const saved = await Booking.findById(results[0].body._id).lean();
  assert.deepEqual([saved.status, saved.payment.status, saved.payment.molliePaymentId, saved.payment.amount], ['confirmed', 'paid', 'tr_paid', 1.5]);
  await refundDue(inHours(200));
  assert.equal(refunds.length, 0);
  assert.equal((await view(ref)).body.refund, 'used');
  assert.equal(await Booking.countDocuments({ status: 'confirmed' }), 1);

  // Cancelling the new one gives the same fee back, once.
  assert.equal((await cancel(cancelRef(saved._id))).body.refund, 'pending');
  await refundDue(inHours(25));
  assert.deepEqual(refunds.map((r) => r.payment), ['tr_paid']);
  assert.equal((await Booking.findById(b._id)).refund.status, 'used');
});

test('one fee pays for one appointment only', async () => {
  const { ref } = await cancelled();
  const results = await Promise.all([book({ creditRef: ref, time: '11:00' }), book({ creditRef: ref, time: '12:00' }), book({ creditRef: ref, time: '13:00' })]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409]);
  assert.ok(results.filter((r) => r.status === 409).every((r) => r.body.details.credit === 'gone'));
  assert.equal(await Booking.countDocuments({ status: 'confirmed' }), 1);
  assert.equal(Object.keys(payments).length, 0);
});

test('a fee is either used or refunded, also at the same moment', async () => {
  for (let round = 0; round < 15; round++) {
    await resetDB(); mails = []; refunds = [];
    await Service.create({ slug: 'contour', name: 'Contour', category: 'contour', duration: 60, price: 12.5 });
    const { ref } = await cancelled();
    const [res] = await Promise.all([book({ creditRef: ref }), new Promise((r) => setTimeout(r, round % 5)).then(() => refundDue(inHours(25)))]);
    await refundDue(inHours(26));
    assert.equal((res.status === 201 ? 1 : 0) + refunds.length, 1, `round ${round}: ${res.status}, ${refunds.length} refund(s)`);
  }
});

test('a fee already sent back, late, made up or being sent back cannot be used; paying still works', async () => {
  const { ref } = await cancelled();
  refundStatus = 500; // Mollie's answer is unclear: it may have gone through
  await refundDue(inHours(25));
  const late = await stored({ hours: 20, paid: true });
  await cancel(cancelRef(late._id), { acceptLate: true });
  const notCancelled = await stored({ hours: 90, paid: true });
  for (const creditRef of [ref, cancelRef(late._id), cancelRef(notCancelled._id), 'x.y', '', null, 5, { $ne: 1 }]) {
    const res = await book({ creditRef });
    assert.deepEqual([res.status, res.body.details], [409, { credit: 'gone' }], JSON.stringify(creditRef));
  }
  const normal = await book();
  assert.equal(normal.status, 201);
  assert.ok(normal.body.checkoutUrl);
});

test('a time that is taken leaves the fee untouched', async () => {
  const { ref } = await cancelled();
  delete process.env.MOLLIE_API_KEY;
  assert.equal((await book({ email: 'x@example.com' })).status, 201);
  process.env.MOLLIE_API_KEY = 'test_key';
  const res = await book({ creditRef: ref });
  assert.equal(res.status, 409);
  assert.equal(res.body.details, undefined);
  assert.equal((await view(ref)).body.refund, 'pending');
  assert.equal((await book({ creditRef: ref, time: '13:00' })).status, 201);
});

test('everything keeps working with emails switched off', async () => {
  delete process.env.MAIL_KEY;
  assert.equal((await request(app).get('/api/payments/config')).body.emails, undefined);
  const res = await request(app).post('/api/bookings').send(payload());
  assert.equal(res.status, 201);
  assert.equal((await cancel(cancelRef(res.body._id))).status, 200);
  await quiet();
  assert.equal(mails.length, 0);
});

test('a link or advert in the name field stays out of the greeting', async () => {
  await request(app).post('/api/bookings').send(payload({ firstName: 'Win nu op evil.example' }));
  await until(() => mails.length);
  assert.ok(!JSON.stringify(mails[0]).includes('evil.example'));
});
