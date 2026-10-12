/**
 * MongoDB connection helper (Mongoose).
 */
'use strict';

const mongoose = require('mongoose');
const env = require('./env');

// Fail fast instead of buffering queries forever when Mongo is unreachable.
mongoose.set('strictQuery', true);

/**
 * Open a connection to MongoDB.
 * @param {string} [uri] optional override (used by the Jest in-memory server)
 */
async function connectDB(uri = env.mongoUri) {
  const conn = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
  });
  if (!env.isTest) {
    // eslint-disable-next-line no-console
    console.log(`[db] MongoDB connected -> ${conn.connection.name}`);
  }
  return conn;
}

async function disconnectDB() {
  await mongoose.connection.close();
}

module.exports = { connectDB, disconnectDB, mongoose };
