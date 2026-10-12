/**
 * Process entry point: connect to MongoDB, then start listening.
 * Also handles graceful shutdown so nodemon restarts don't leak sockets.
 */
'use strict';

const app = require('./app');
const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { scheduleRetention } = require('./services/retention');

async function start() {
  try {
    await connectDB();
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[db] Could not connect to MongoDB:', err.message);
    // eslint-disable-next-line no-console
    console.error('     Check MONGODB_URI in server/.env and that MongoDB is running.');
    process.exit(1);
  }

  // Delete journey data after the trip (privacy promise).
  scheduleRetention();

  const server = app.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(`[http] YatSwap API listening on http://localhost:${env.port}`);
    // eslint-disable-next-line no-console
    console.log(`[http] Landing page  -> http://localhost:${env.port}/`);
    // eslint-disable-next-line no-console
    console.log(`[http] Health check  -> http://localhost:${env.port}/api/health`);
  });

  const shutdown = (signal) => {
    // eslint-disable-next-line no-console
    console.log(`\n[http] ${signal} received, shutting down...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
