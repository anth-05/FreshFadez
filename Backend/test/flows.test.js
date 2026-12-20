// Happy and sad flows around booking and paying, from the customer's side.
import { test, before, after, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import Service from '../src/models/Service.js';
import Booking from '../src/models/Booking.js';
import { syncOpenPayments } from '../src/lib/mollie.js';
import { addDays, nowInShop, weekdayOf } from '../src/config/businessHours.js';
import { startTestServer, stopTestServer, resetDB } from './helpers/testServer.js';

let app, payments, mollieDown, onCreate;
const realFetch = globalThis.fetch;
const REQ = 'a'.repeat(32);

function nextDay(weekday) {
  let d = addDays(nowInShop().date, 1);
  while (weekdayOf(d) !== weekday) d = addDays(d, 1);
  return d;
}
const payload = (o = {}) => ({
  firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com', phone: '0612345678', acceptedPolicy: true,
  serviceSlugs: ['contour'], date: nextDay(1), time: '12:00', requestId: REQ, ...o,
});
const post = (o) => request(app).post('/api/bookings').send(payload(o));
const hook = (id) => request(app).post('/api/payments/webhook').type('form').send({ id });
const withPayments = () => Object.assign(process.env, { MOLLIE_API_KEY: 'test_key', FRONTEND_URL: 'https://ff.test', API_PUBLIC_URL: 'https://api.ff.test' });

before(async () => {
  app = await startTestServer();
  await Booking.init();
});
after(stopTestServer);
beforeEach(async () => {
  await resetDB();
  payments = {};
  mollieDown = false;
  onCreate = null;
  mock.method(console, 'error', () => {});
  globalThis.fetch = async (url, opts = {}) => {
    if (mollieDown) throw new Error('network down');
    const json = (s, b) => new Response(JSON.stringify(b), { status: s });
    const id = new URL(url).pathname.split('/')[3];
    if (opts.method === 'POST') {
      const p = { id: `tr_${Object.keys(payments).length + 1}`, status: 'open', metadata: JSON.parse(opts.body).metadata };
      p._links = { checkout: { href: `https://mollie.test/${p.id}` } };
      payments[p.id] = p;
      await onCreate?.(p);
      return json(201, p);
    }
    return payments[id] ? json(200, payments[id]) : json(404, {});
  };
  await Service.create([
    { slug: 'contour', name: 'Contour', category: 'contour', duration: 60, price: 12.5 },
    { slug: 'baard', name: 'Baard', category: 'baard', duration: 30, price: 12.5 },
    { slug: 'knippen-baard', name: 'Knippen', category: 'knippen', duration: 60, price: 25 },
    { slug: 'kids', name: 'Kids', category: 'kids', duration: 60, price: 20 },
  ]);
});
afterEach(() => {
  mock.restoreAll();
  globalThis.fetch = realFetch;
  for (const k of ['MOLLIE_API_KEY', 'FRONTEND_URL', 'API_PUBLIC_URL']) delete process.env[k];
});

test('sending the same booking again gives back the first one', async () => {
  const a = await post();
  const b = await post();
  assert.deepEqual([a.status, b.status], [201, 201]);
  assert.equal(a.body._id, b.body._id);
  assert.equal(await Booking.countDocuments(), 1);
});

test('the same booking sent five times at once is stored once and always succeeds', async () => {
  const all = await Promise.all(Array.from({ length: 5 }, () => post()));
  assert.deepEqual(all.map((r) => r.status), [201, 201, 201, 201, 201]);
  assert.equal(new Set(all.map((r) => r.body._id)).size, 1);
});

test('five different customers at once: one gets the time, four are told it is taken', async () => {
  const all = await Promise.all(Array.from({ length: 5 }, (_, i) => post({ requestId: String(i).repeat(32), email: `c${i}@example.com` })));
  assert.deepEqual(all.map((r) => r.status).sort(), [201, 409, 409, 409, 409]);
});

test('a strange requestId is refused', async () => {
  for (const requestId of ['short', 5, { $ne: 1 }, 'x'.repeat(65)]) assert.equal((await post({ requestId })).status, 400);
});

test('back from the payment page: a second try leads to the same payment', async () => {
  withPayments();
  const a = await post();
  const b = await post();
  assert.equal(b.status, 201);
  assert.equal(a.body.checkoutUrl, b.body.checkoutUrl);
  assert.equal(Object.keys(payments).length, 1);
});

test('a second try after paying is confirmed without paying twice', async () => {
  withPayments();
  await post();
  payments.tr_1.status = 'paid';
  const b = await post();
  assert.equal(b.status, 201);
  assert.equal(b.body.checkoutUrl, undefined);
  assert.equal(b.body.payment.status, 'paid');
});

test('a second try after a failed payment starts a new one', async () => {
  withPayments();
  await post();
  payments.tr_1.status = 'canceled';
  const b = await post();
  assert.equal(b.status, 201);
  assert.equal(b.body.checkoutUrl, 'https://mollie.test/tr_2');
  assert.equal(await Booking.countDocuments({ status: 'confirmed' }), 1);
});

test('Mollie reporting "paid" before we stored the payment is not lost', async () => {
  withPayments();
  onCreate = async (p) => {
    p.status = 'paid';
    assert.equal((await hook(p.id)).status, 200);
    p.status = 'open'; // what the create call still answers
  };
  const res = await post();
  assert.equal(res.status, 201);
  assert.equal((await Booking.findById(res.body._id)).payment.status, 'paid');
});

test('Mollie out of order: the customer gets a clear error and the time is free again', async () => {
  withPayments();
  mollieDown = true;
  assert.equal((await post()).status, 502);
  mollieDown = false;
  assert.equal((await post()).status, 201);
});

test('an abandoned payment frees the time, even if Mollie never reports it', async () => {
  withPayments();
  const res = await post();
  payments.tr_1.status = 'expired';
  assert.equal(await syncOpenPayments(), 0); // too fresh to check
  assert.equal(await syncOpenPayments(new Date(Date.now() + 30 * 60 * 1000)), 1);
  assert.equal((await Booking.findById(res.body._id)).status, 'cancelled');
  assert.equal((await post({ requestId: 'b'.repeat(32) })).status, 201);
});

test('an open payment can be picked up again, a finished one cannot', async () => {
  withPayments();
  const { body } = await post();
  const look = async () => (await request(app).get(`/api/payments/bookings/${body._id}`)).body;
  assert.equal((await look()).checkoutUrl, 'https://mollie.test/tr_1');
  assert.equal((await look()).email, undefined);
  payments.tr_1.status = 'paid';
  assert.equal((await look()).checkoutUrl, undefined);
});

test('checking open payments survives Mollie being down', async () => {
  withPayments();
  await post();
  mollieDown = true;
  assert.equal(await syncOpenPayments(new Date(Date.now() + 30 * 60 * 1000)), 1);
  assert.equal(await Booking.countDocuments({ status: 'confirmed' }), 1);
});

test('paid after the shop cancelled: the website hears both', async () => {
  withPayments();
  const { body } = await post();
  await Booking.updateOne({ _id: body._id }, { status: 'cancelled' });
  payments.tr_1.status = 'paid';
  await hook('tr_1');
  const seen = (await request(app).get(`/api/payments/bookings/${body._id}`)).body;
  assert.equal(seen.status, 'cancelled');
  assert.equal(seen.paymentStatus, 'paid');
});

test('all services in one booking can still be edited by the barber without being cut short', async () => {
  const made = await post({ serviceSlugs: ['contour', 'baard', 'knippen-baard', 'kids'] });
  assert.equal(made.body.length, 210);
  const login = await request(app).post('/api/auth/login').send({ email: process.env.BARBER_EMAIL, password: process.env.BARBER_PASSWORD });
  const patch = (b) => request(app).patch(`/api/barber/bookings/${made.body._id}`).set('Authorization', `Bearer ${login.body.token}`).send(b);
  const same = await patch({ notes: 'neemt zoon mee', length: 210 });
  assert.equal(same.status, 200);
  assert.equal(same.body.length, 210);
  assert.equal((await patch({ length: 225 })).status, 400);
});

test('an admin cannot bring back a cancelled booking onto a taken time', async () => {
  const a = await post();
  const admin = (id, status) => request(app).patch(`/api/bookings/${id}`).set('x-api-key', 'test-admin-key').send({ status });
  assert.ok((await admin(a.body._id, 'cancelled')).body.cancelledAt);
  assert.equal((await post({ requestId: 'c'.repeat(32) })).status, 201);
  assert.equal((await admin(a.body._id, 'confirmed')).status, 409);
});

test('odd input is refused politely, never a server error', async () => {
  for (const o of [
    { date: '2026-02-30' }, { date: null }, { date: { $gt: '' } }, { time: '25:00' }, { time: ['12:00'] }, { serviceSlugs: 'contour' }, { serviceSlugs: [] },
    { serviceSlugs: ['contour', 'contour'] }, { serviceSlugs: ['weg'] }, { firstName: '   ' }, { firstName: 5 }, { email: 'a@b' }, { phone: '123' }, { phone: 'bel me' },
    { notes: 'x'.repeat(501) }, { notes: null }, { acceptedPolicy: 'true' }, { date: nextDay(0) }, { date: addDays(nowInShop().date, 15) }, { date: '2020-01-06' }, { time: '12:30' }, { time: '21:00' },
  ]) {
    const res = await post(o);
    assert.equal(res.status, 400, `${JSON.stringify(o)} -> ${res.status} ${JSON.stringify(res.body)}`);
  }
  assert.equal((await request(app).post('/api/bookings').send([])).status, 400);
  assert.equal((await request(app).post('/api/bookings').send(payload({ notes: 'x'.repeat(20000) }))).status, 413);
  assert.equal(await Booking.countDocuments(), 0);
});
