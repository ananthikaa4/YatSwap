/**
 * npm run purge - run the retention job once and exit.
 */
'use strict';

const { connectDB, disconnectDB } = require('../config/db');
const { purgeExpiredJourneys, RETENTION_DAYS } = require('../services/retention');

/* eslint-disable no-console */
(async () => {
  await connectDB();
  const result = await purgeExpiredJourneys();
  console.log(`[purge] journeys older than ${RETENTION_DAYS} day(s) after travel:`, result);
  await disconnectDB();
})().catch(async (err) => {
  console.error('[purge] failed:', err);
  await disconnectDB();
  process.exitCode = 1;
});
