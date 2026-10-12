/**
 * Privacy helpers.
 *
 * YatSwap deliberately stores as little identifying data as possible:
 *  - the raw PNR is never persisted, only a SHA-256 hash (so we can still
 *    detect duplicates and look a journey up again);
 *  - names shown to other passengers are masked ("Ananya Sharma" -> "Ananya S.").
 */
'use strict';

const crypto = require('crypto');

/** SHA-256 hex digest of a PNR (or any string). */
function sha256(value) {
  return crypto.createHash('sha256').update(String(value).trim()).digest('hex');
}

/**
 * Turn a full name into a display-safe masked name.
 * "Ananya Sharma"  -> "Ananya S."
 * "Ravi"           -> "Ravi"
 * ""               -> "Yatri"
 */
function maskName(fullName = '') {
  const parts = String(fullName).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Yatri';
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}

/** "ananya@example.com" -> "an*****@example.com" (for support screens). */
function maskEmail(email = '') {
  const [user, domain] = String(email).split('@');
  if (!domain) return '';
  const head = user.slice(0, 2);
  return `${head}${'*'.repeat(Math.max(3, user.length - 2))}@${domain}`;
}

/** Strip anything that looks like a PNR / email / phone before sending to Groq. */
function stripPii(text = '') {
  return String(text)
    .replace(/\b\d{10}\b/g, '[pnr-hidden]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email-hidden]')
    .replace(/\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g, '[phone-hidden]');
}

module.exports = { sha256, maskName, maskEmail, stripPii };
