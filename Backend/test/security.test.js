// Checks that customer details stay private. Needs no database, so it runs anywhere.
import { test, before, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import Booking from '../src/models/Booking.js';
import Service from '../src/models/Service.js';
import { eraseOldCustomerDetails } from '../src/lib/privacy.js';

const ID = '64b000000000000000000001';
const customer = { firstName: 'Ali', lastName: 'Yilmaz', email: 'ali@example.com', phone: '0612345678', notes: 'geheim' };
const past = { _id: ID, ...customer, date: '2020-01-06', time: '12:00', length: 60, status: 'confirmed', services: [], totalPrice: 25, totalDuration: 60 };
const chain = (value) => ({ lean: async () => value, sort: () => chain(value), select: () => chain(value) });

let app;
before(() => {
  Object.assign(process.env, { ADMIN_API_KEY: 'test-admin-key', SESSION_SECRET: 's', BARBER_EMAIL: 'b@example.com', BARBER_PASSWORD: 'first-password' });
  delete process.env.MOLLIE_API_KEY;
  app = createApp({ rateLimits: false });
});
beforeEach(() => {
  mock.restoreAll();
  process.env.BARBER_PASSWORD = 'first-password';
});
const login = async () =>
  (await request(app).post('/api/auth/login').send({ email: 'b@example.com', password: process.env.BARBER_PASSWORD })).body.token;

test('every customer route refuses visitors without a login', async () => {
  for (const [method, path] of [
    ['get', '/api/barber/bookings'], ['post', '/api/barber/bookings'], ['patch', `/api/barber/bookings/${ID}`],
    ['post', `/api/barber/bookings/${ID}/cancel`], ['post', `/api/barber/bookings/${ID}/reschedule`], ['post', `/api/barber/bookings/${ID}/erase`],
    ['get', '/api/barber/slots'], ['get', '/api/barber/blocks'], ['post', '/api/barber/blocks'], ['delete', `/api/barber/blocks/${ID}`],
    ['get', '/api/bookings'], ['get', `/api/bookings/${ID}`], ['patch', `/api/bookings/${ID}`],
  ]) {
    const res = await request(app)[method](path);
    assert.equal(res.status, 401, `${method} ${path}`);
  }
});

test('a forged or tampered login token is refused', async () => {
  const token = await login();
  const [payload, sig] = token.split('.');
  const other = Buffer.from(JSON.stringify({ sub: 'x', exp: Date.now() + 1e9 })).toString('base64url');
  for (const bad of ['', 'x.y', `${other}.${sig}`, `${payload}.`, payload]) {
    assert.equal((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${bad}`)).status, 401);
  }
});

test('changing the password signs out every device', async () => {
  const token = await login();
  const me = () => request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
  assert.equal((await me()).status, 200);
  process.env.BARBER_PASSWORD = 'second-password';
  assert.equal((await me()).status, 401);
});

test('unexpected errors say nothing about the inside of the system', async () => {
  mock.method(console, 'error', () => {});
  mock.method(Service, 'find', () => { throw new Error('mongodb://user:secret@host ali@example.com'); });
  const res = await request(app).get('/api/services');
  assert.equal(res.status, 500);
  assert.deepEqual(res.body, { error: 'Server error' });
});

test('broken JSON gets a plain 400', async () => {
  const res = await request(app).post('/api/bookings').set('Content-Type', 'application/json').send('{"a":');
  assert.equal(res.status, 400);
  assert.deepEqual(res.body, { error: 'Invalid request' });
});

test('answers are never stored by browsers or proxies', async () => {
  assert.equal((await request(app).get('/api/health')).headers['cache-control'], 'no-store');
});

test('the admin list refuses database operators and bad ids', async () => {
  const find = mock.method(Booking, 'find', () => chain([]));
  const key = { 'x-api-key': 'test-admin-key' };
  assert.equal((await request(app).get('/api/bookings?status[$ne]=x').set(key)).status, 400);
  assert.equal(find.mock.callCount(), 0);
  assert.equal((await request(app).get('/api/bookings/nope').set(key)).status, 404);
  assert.equal((await request(app).get('/api/bookings').set(key)).status, 200);
});

test('a spam bot that fills in the hidden field is refused', async () => {
  const create = mock.method(Booking, 'create', async () => assert.fail('should not book'));
  const res = await request(app).post('/api/bookings').send({ ...customer, website: 'http://spam', acceptedPolicy: true });
  assert.equal(res.status, 400);
  assert.equal(create.mock.callCount(), 0);
});

test('services must be plain text', async () => {
  const res = await request(app).post('/api/bookings').send({ ...customer, acceptedPolicy: true, serviceSlugs: [{ $ne: 1 }], date: '2030-01-01', time: '12:00' });
  assert.equal(res.status, 400);
});

test('on a live server no origin is allowed unless it is listed', async () => {
  const ask = (a, origin) => request(a).get('/api/health').set('Origin', origin);
  process.env.NODE_ENV = 'production';
  delete process.env.FRONTEND_ORIGIN;
  assert.equal((await ask(createApp(), 'https://evil.example')).headers['access-control-allow-origin'], undefined);
  process.env.FRONTEND_ORIGIN = 'https://freshfadezstudios.nl,https://www.freshfadezstudios.nl';
  const listed = createApp();
  assert.equal((await ask(listed, 'https://evil.example')).headers['access-control-allow-origin'], undefined);
  assert.equal((await ask(listed, 'https://freshfadezstudios.nl')).headers['access-control-allow-origin'], 'https://freshfadezstudios.nl');
  delete process.env.FRONTEND_ORIGIN;
  delete process.env.NODE_ENV;
});

test('login attempts are limited', async () => {
  const limited = createApp();
  let last;
  for (let i = 0; i < 11; i++) last = await request(limited).post('/api/auth/login').send({ email: 'b@example.com', password: 'wrong' });
  assert.equal(last.status, 429);
});

test('wiping removes every personal detail, but not from an upcoming appointment', async () => {
  const auth = { Authorization: `Bearer ${await login()}` };
  let saved;
  mock.method(Booking, 'findById', () => chain(past));
  mock.method(Booking, 'findOneAndUpdate', async (_, update) => (saved = update));
  assert.equal((await request(app).post(`/api/barber/bookings/${ID}/erase`).set(auth)).status, 200);
  for (const value of Object.values(customer)) assert.ok(!JSON.stringify(saved).includes(value), value);
  for (const field of Object.keys(customer)) assert.ok(field in saved.$set, field);

  mock.method(Booking, 'findById', () => chain({ ...past, date: '2999-01-07' }));
  assert.equal((await request(app).post(`/api/barber/bookings/${ID}/erase`).set(auth)).status, 400);
});

test('automatic wiping only runs when a period of 30 days or more is set', async () => {
  const update = mock.method(Booking, 'updateMany', async () => ({ modifiedCount: 3 }));
  for (const off of ['', '0', '5', 'abc']) {
    process.env.DATA_RETENTION_DAYS = off;
    assert.equal(await eraseOldCustomerDetails(), 0);
  }
  assert.equal(update.mock.callCount(), 0);
  process.env.DATA_RETENTION_DAYS = '365';
  assert.equal(await eraseOldCustomerDetails(), 3);
  delete process.env.DATA_RETENTION_DAYS;
});

test('the answer after booking does not repeat the customer details', async () => {
  mock.method(Service, 'find', () => chain([{ slug: 'contour', name: 'Contour', price: 12.5, duration: 60 }]));
  mock.method(Booking, 'find', () => chain([]));
  const { default: Block } = await import('../src/models/Block.js');
  mock.method(Block, 'find', () => chain([]));
  mock.method(Booking, 'create', async (doc) => new Booking(doc));
  const { HOLIDAYS } = await import('../src/config/businessHours.js');
  HOLIDAYS.length = 0; // the real ones may cover the day booked here
  const d = new Date(Date.now() + 3 * 864e5);
  if (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1);
  const res = await request(app).post('/api/bookings').send({ ...customer, acceptedPolicy: true, serviceSlugs: ['contour'], date: d.toISOString().slice(0, 10), time: '12:00' });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  for (const value of Object.values(customer)) assert.ok(!JSON.stringify(res.body).includes(value), value);
  assert.equal(res.body.totalPrice, 12.5);
});
