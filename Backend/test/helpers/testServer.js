import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../../src/app.js';
import { HOLIDAYS } from '../../src/config/businessHours.js';

let mongod;

export async function startTestServer() {
  // The tests book in the coming days; real holidays would get in the way.
  HOLIDAYS.length = 0;
  // TEST_MONGODB_URI points the tests at a database you already run; each test file gets its own name.
  if (process.env.TEST_MONGODB_URI) {
    await mongoose.connect(process.env.TEST_MONGODB_URI, { dbName: `ff-test-${process.pid}` });
  } else {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
  }
  process.env.ADMIN_API_KEY = 'test-admin-key';
  process.env.SESSION_SECRET = 'test-session-secret';
  process.env.BARBER_EMAIL = 'saph@freshfadez.com';
  process.env.BARBER_PASSWORD = 'test-password';
  // Tests create far more bookings than a real customer could; limits would make them flaky.
  return createApp({ rateLimits: false });
}

export async function stopTestServer() {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
}

export async function resetDB() {
  const { collections } = mongoose.connection;
  await Promise.all(Object.values(collections).map((c) => c.deleteMany({})));
}
