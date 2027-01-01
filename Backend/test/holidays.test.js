import { test, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import Service from '../src/models/Service.js';
import { HOLIDAYS, addDays, bookableDaysAhead, isClosedOn, nowInShop } from '../src/config/businessHours.js';
import { startTestServer, stopTestServer, resetDB } from './helpers/testServer.js';

let app;
before(async () => { app = await startTestServer(); });
after(stopTestServer);
beforeEach(async () => {
  await resetDB();
  await Service.create({ slug: 'contour', name: 'Contour', category: 'contour', duration: 60, price: 12.5 });
});
afterEach(() => { HOLIDAYS.length = 0; });

const openFrom = (d) => { while (isClosedOn(d)) d = addDays(d, 1); return d; };
const book = (date) => request(app).post('/api/bookings').send({ firstName: 'Jane', lastName: 'Doe', email: 'jane@example.com', phone: '0612345678', acceptedPolicy: true, serviceSlugs: ['contour'], date, time: '11:00' });

test('holiday days are refused, the first day back can be booked', async () => {
  const today = nowInShop().date;
  let last = addDays(today, 16);
  while (isClosedOn(addDays(last, 1))) last = addDays(last, 1);
  HOLIDAYS.push({ from: today, to: last });
  const away = openFrom(addDays(today, 3));
  assert.deepEqual((await request(app).get(`/api/availability?date=${away}`)).body, { date: away, closed: true, slots: [] });
  assert.equal((await book(away)).status, 409);
  assert.equal((await book(addDays(last, 1))).status, 201);
  assert.equal((await book(openFrom(addDays(last, 16)))).status, 400);
});

test('two weeks count from the first day back, and as usual outside a holiday', () => {
  HOLIDAYS.push({ from: '2027-01-01', to: '2027-01-17' });
  assert.equal(addDays('2027-01-01', bookableDaysAhead('2027-01-01')), '2027-02-01');
  assert.equal(addDays('2027-01-17', bookableDaysAhead('2027-01-17')), '2027-02-01');
  assert.equal(bookableDaysAhead('2027-01-18'), 14);
  assert.equal(bookableDaysAhead('2026-12-31'), 14);
});
