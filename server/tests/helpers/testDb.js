/**
 * Test database helper.
 *
 * Uses MONGODB_TEST_URI when set (e.g. a local mongod or an Atlas test
 * cluster); otherwise spins up an in-memory MongoDB with
 * mongodb-memory-server, so `npm test` needs no setup at all.
 */
'use strict';

const mongoose = require('mongoose');

let memoryServer = null;

async function startTestDb() {
  let uri = process.env.MONGODB_TEST_URI;
  if (!uri) {
    // Lazy require: only needed when no external test DB is configured.
    // eslint-disable-next-line global-require
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create({ instance: { launchTimeout: 60000 } });
    uri = memoryServer.getUri();
  }
  // A unique database name per test file keeps parallel runs isolated.
  const dbName = `yatswap_test_${process.pid}_${Date.now()}`;
  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 15000 });
  // Build indexes up front so unique constraints behave like production.
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
}

async function stopTestDb() {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.db.dropDatabase();
    await mongoose.connection.close();
  }
  if (memoryServer) await memoryServer.stop();
}

module.exports = { startTestDb, stopTestDb };
