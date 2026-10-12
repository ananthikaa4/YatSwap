/**
 * YatriBot - the in-app assistant.
 *
 * Privacy pipeline (nothing identifying ever leaves the server):
 *   1. keep only the last 10 chat turns
 *   2. stripPii(): 10-digit PNRs, emails and phone numbers are masked
 *   3. the user's own name is replaced with "[name]"
 *   4. the system prompt describes journeys only as train/class/coach/berth
 *      type - never PNR, email or real name
 *
 * Swap suggestions: the model is told to append
 *   <swap_request>{ ...json... }</swap_request>
 * when the user describes a berth they need. We strip that tag from the
 * visible reply, validate the JSON, and return it as `suggestion` so the UI
 * can show a confirmation card that pre-fills /requests/new.
 *
 * With no GROQ_API_KEY (or if Groq is down) a small rule-based responder
 * answers instead, so the feature still demos offline.
 */
'use strict';

const { chatCompletion, isConfigured } = require('./groq');
const { stripPii } = require('../utils/privacy');
const { LANGUAGE_NAMES, BERTH_TYPES } = require('../utils/constants');
const { berthTypesForClass } = require('../utils/berth');

const HISTORY_LIMIT = 10;
const MAX_CONTENT = 1000;

/* ------------------------------------------------------------------ */
/* 1. Sanitising                                                       */
/* ------------------------------------------------------------------ */

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Remove PII and the user's own name parts from a piece of text. */
function scrub(text, user) {
  let out = stripPii(String(text || '').slice(0, MAX_CONTENT));
  const nameParts = String(user?.displayName || '')
    .split(/\s+/)
    .filter((p) => p.length >= 3);
  for (const part of nameParts) {
    out = out.replace(new RegExp(`\\b${escapeRegex(part)}\\b`, 'gi'), '[name]');
  }
  return out;
}

/** Last N turns, roles whitelisted, every message scrubbed. */
function sanitizeHistory(messages, user) {
  return (messages || [])
    .filter((m) => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string' && m.content.trim())
    .slice(-HISTORY_LIMIT)
    .map((m) => ({ role: m.role, content: scrub(m.content, user) }));
}

/* ------------------------------------------------------------------ */
/* 2. Prompt                                                           */
/* ------------------------------------------------------------------ */

/** Non-identifying description of upcoming journeys for context. */
const describeJourneys = (journeys) =>
  journeys.length
    ? journeys
        .map((j) => `train ${j.trainNo} (${j.trainName}), class ${j.travelClass}, coach ${j.coach}, berth type ${j.berthType}, status ${j.bookingStatus}`)
        .join('; ')
    : 'none added yet';

function buildSystemPrompt(user, journeys) {
  const language = LANGUAGE_NAMES[user.language] || 'English';
  return [
    'You are YatriBot, the friendly assistant inside YatSwap - an app that helps Indian Railways passengers on the SAME train and date exchange berths with mutual consent.',
    `Always reply in ${language}. Keep answers short (under 120 words), warm and practical. Use simple words.`,
    '',
    'You can explain:',
    '- Berth codes: LB lower, MB middle, UB upper, SL side lower, SU side upper. Chair car seats: WS window, MS middle, AS aisle.',
    '- Booking status: CNF confirmed (has a fixed berth); RAC reservation against cancellation (shares a side lower berth, may get a full berth after chart preparation); WL waitlisted (no berth yet). Only CNF tickets can swap on YatSwap.',
    '- How YatSwap works: add PNR -> create swap request -> engine finds a direct swap or a 3-4 person chain swap -> everyone accepts -> masked chat -> meet on board and confirm with each other\'s 6-character codes -> inform the TTE -> rate each other.',
    '- Priority assist: seniors, pregnant women and persons with disabilities asking for a lower berth are matched first; helpers earn a Good Samaritan badge.',
    '- Trust score: starts at 50, +5 per completed swap (max +30), +/- from ratings, -10 per no-show, -15 per upheld report.',
    '- Women safety mode, family regroup, and polite train etiquette (quiet hours 10pm-6am, middle berth folds down at night).',
    '',
    'Strict rules:',
    '- NEVER help with ticket transfer, resale, name changes, or any paid / money-based swap. Refuse politely: YatSwap only arranges free berth exchanges between confirmed passengers with mutual consent.',
    '- For official rules, refunds, complaints or emergencies, direct the user to IRCTC (irctc.co.in) or helpline 139 (RPF security: 182).',
    '- Never ask for or repeat PNR numbers, phone numbers, emails or full names.',
    '- If the user describes a berth they want or need, end your reply with ONE extra line exactly in this form (valid JSON, codes only from LB MB UB SL SU WS MS AS):',
    '<swap_request>{"wantedBerthTypes":["LB","SL"],"sameCoachOnly":false,"womenOnly":false,"reason":"short reason in English"}</swap_request>',
    '',
    `Passenger context (no personal data): priority category: ${user.priorityCategory || 'none'}; women safety mode: ${user.womenSafetyMode ? 'on' : 'off'}; upcoming journeys: ${describeJourneys(journeys)}.`,
  ].join('\n');
}

/* ------------------------------------------------------------------ */
/* 3. Suggestion parsing                                               */
/* ------------------------------------------------------------------ */

/**
 * Find the suggestion block. LLMs are not perfectly consistent with the
 * closing tag (seen in practice: `</swap_request>`, `<\/swap_request>`,
 * `</swap_request` or none at all), so we locate the opening tag and take
 * the first balanced {...} JSON object after it.
 * @returns {{ json:string, start:number, end:number } | null}
 */
function findSuggestionBlock(text) {
  const open = text.search(/<swap_request>/i);
  if (open === -1) return null;

  const braceStart = text.indexOf('{', open);
  if (braceStart === -1) return null;

  // Walk to the matching closing brace (strings may contain braces).
  let depth = 0;
  let inString = false;
  let braceEnd = -1;
  for (let i = braceStart; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (ch === '\\') i += 1;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        braceEnd = i;
        break;
      }
    }
  }
  if (braceEnd === -1) return null;

  // Swallow whatever closing-tag variant follows the JSON.
  const tail = text.slice(braceEnd + 1).match(/^\s*(<\\?\/swap_request>?)?/i);
  return { json: text.slice(braceStart, braceEnd + 1), start: open, end: braceEnd + 1 + (tail ? tail[0].length : 0) };
}

/**
 * Pull the suggestion out of the model's reply and validate it.
 * @returns {{ reply:string, suggestion:object|null }}
 */
function extractSuggestion(rawReply, { user, journey } = {}) {
  const block = findSuggestionBlock(rawReply);
  // Never show the raw tag to the user, even if it can't be parsed.
  const reply = (block ? rawReply.slice(0, block.start) + rawReply.slice(block.end) : rawReply)
    .replace(/<\\?\/?swap_request>?/gi, '')
    .trim();
  if (!block) return { reply, suggestion: null };

  try {
    const data = JSON.parse(block.json);
    const allowed = journey ? berthTypesForClass(journey.travelClass) : BERTH_TYPES;
    const types = [...new Set((Array.isArray(data.wantedBerthTypes) ? data.wantedBerthTypes : []).map((t) => String(t).toUpperCase()))]
      .filter((t) => allowed.includes(t));
    if (!types.length) return { reply, suggestion: null };

    return {
      reply,
      suggestion: {
        wantedBerthTypes: types,
        sameCoachOnly: Boolean(data.sameCoachOnly),
        // Women-only only makes sense (and is only allowed) for women.
        womenOnly: Boolean(data.womenOnly) && user?.gender === 'female',
        reason: String(data.reason || '').slice(0, 200),
        journey: journey
          ? { id: String(journey._id), label: `${journey.trainNo} ${journey.trainName} · ${journey.coach}/${journey.berthNo} ${journey.berthType}` }
          : null,
      },
    };
  } catch {
    return { reply, suggestion: null };
  }
}

/* ------------------------------------------------------------------ */
/* 4. Offline fallback                                                 */
/* ------------------------------------------------------------------ */


/** Very small rule-based responder used when Groq is unavailable. */
function offlineReply(text, user) {
  const t = text.toLowerCase();

  if (/(sell|resell|resale|transfer|buy).*(ticket|berth|seat)|(ticket|berth|seat).*(sell|transfer)|\bpay\b|money|rupee|₹|upi/.test(t)) {
    return 'Sorry, I can’t help with that. YatSwap only arranges free berth exchanges between confirmed passengers on the same train, with everyone’s consent. Tickets are never transferred or sold, and no money changes hands. For official rules please visit irctc.co.in or call 139.';
  }
  if (/\brac\b|\bwl\b|waitlist|wait list|\bcnf\b|confirm/.test(t)) {
    return 'CNF means confirmed: you have a fixed berth. RAC (reservation against cancellation) means you share a side lower berth and may get a full berth after the chart is prepared. WL means waitlisted: no berth yet. Only CNF tickets can swap on YatSwap.';
  }
  if (/(need|want|prefer|give me|looking for).*(lower|upper|middle|side|window|aisle)|(lower|upper|side) berth/.test(t)) {
    const types = [];
    if (/side lower/.test(t)) types.push('SL');
    else if (/lower/.test(t)) types.push('LB', 'SL');
    if (/side upper/.test(t)) types.push('SU');
    else if (/upper/.test(t) && !/lower/.test(t)) types.push('UB');
    if (/middle/.test(t)) types.push('MB');
    if (/window/.test(t)) types.push('WS');
    if (/aisle/.test(t)) types.push('AS');
    const suggestion = types.length
      ? `<swap_request>${JSON.stringify({
          wantedBerthTypes: [...new Set(types)],
          sameCoachOnly: /same coach|my coach/.test(t),
          womenOnly: /women|ladies|female/.test(t),
          reason: text.slice(0, 120),
        })}</swap_request>`
      : '';
    return `I can help you ask for that. I have drafted a swap request below: check it and tap “Create request”. ${
      user.priorityCategory !== 'none' ? 'As a priority passenger you will be matched first for a lower berth.' : ''
    }${suggestion}`;
  }
  if (/\b(lb|mb|ub|sl|su)\b|berth code|what is (lb|ub|sl)/.test(t)) {
    return 'Berth codes: LB = lower, MB = middle, UB = upper, SL = side lower, SU = side upper. In chair car: WS = window, MS = middle, AS = aisle seat.';
  }
  if (/trust|badge|score|rating/.test(t)) {
    return 'Your trust score starts at 50. Each completed swap adds 5 (up to 30), good ratings add up to 10, and no-shows or upheld reports reduce it. Below 60 you are “New”, 60-84 “Trusted”, 85+ “Super Yatri”.';
  }
  if (/how|work|start|use|steps/.test(t)) {
    return 'Add your PNR, create a swap request with the berths you would accept, and YatSwap finds a direct or chain swap on your train. Everyone accepts, you chat (masked), meet on board, confirm with each other’s codes, inform the TTE, and rate each other.';
  }
  if (/safe|women|harass|emergency|help/.test(t)) {
    return 'Turn on Women safety mode in your profile to match only with women. Meet in the coach, never share your phone number, and report anyone who behaves badly. In an emergency call RPF on 182 or the rail helpline 139.';
  }
  return 'Namaste! I am YatriBot. Ask me about berth codes, RAC or WL, how swaps work, your trust score, or tell me which berth you need and I will draft a request for you.';
}

/* ------------------------------------------------------------------ */
/* 5. Main entry                                                       */
/* ------------------------------------------------------------------ */

/**
 * @param {object} user        req.user (Mongo doc)
 * @param {object[]} history   [{role, content}]
 * @param {object[]} journeys  upcoming journeys (for context + suggestion target)
 */
async function askYatriBot(user, history, journeys = []) {
  const clean = sanitizeHistory(history, user);
  const lastUser = [...clean].reverse().find((m) => m.role === 'user');
  if (!lastUser) return { reply: 'Please type a question.', suggestion: null, source: 'offline' };

  // Journey a suggestion would apply to: the soonest confirmed one.
  const target = journeys.find((j) => j.eligibleForSwap) || null;

  let raw;
  let source = 'groq';
  if (isConfigured()) {
    try {
      raw = await chatCompletion([{ role: 'system', content: buildSystemPrompt(user, journeys) }, ...clean]);
    } catch {
      source = 'offline';
    }
  } else {
    source = 'offline';
  }
  // The fallback answers quietly - setup hints belong in server logs, not in replies.
  if (source === 'offline') raw = offlineReply(lastUser.content, user);

  const { reply, suggestion } = extractSuggestion(raw, { user, journey: target });
  return { reply, suggestion, source };
}

/**
 * Translate a chat message for the reader. Returns null when Groq is not
 * configured (the controller turns that into a 503).
 */
async function translateText(text, fromLang, toLang) {
  if (!isConfigured()) return null;
  const from = LANGUAGE_NAMES[fromLang] || 'the original language';
  const to = LANGUAGE_NAMES[toLang] || 'English';
  return chatCompletion(
    [
      {
        role: 'system',
        content: `Translate the user's message from ${from} to ${to}. Reply with ONLY the translation, no quotes or notes. Keep berth codes like LB, UB, S4/22 unchanged.`,
      },
      { role: 'user', content: stripPii(text) },
    ],
    { temperature: 0.1, maxTokens: 300 }
  );
}

module.exports = {
  askYatriBot,
  translateText,
  sanitizeHistory,
  buildSystemPrompt,
  extractSuggestion,
  offlineReply,
  scrub,
  HISTORY_LIMIT,
};
