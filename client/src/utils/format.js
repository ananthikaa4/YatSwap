/** Small presentation helpers shared by components. */

const dateFmt = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC', // journeyDate is stored as UTC midnight of the travel day
});

export const formatDate = (value) => (value ? dateFmt.format(new Date(value)) : '');

/** "2026-10-06" for <input type="date"> */
export const toInputDate = (value) => (value ? new Date(value).toISOString().slice(0, 10) : '');

/** Today's date as YYYY-MM-DD in the user's local time zone. */
export const todayInput = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** "in 2 days", "today", "3 days ago" */
export function relativeDay(value) {
  if (!value) return '';
  const target = new Date(value);
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((target.getTime() - todayUtc) / 86400000);
  if (diff === 0) return 'today';
  if (diff === 1) return 'tomorrow';
  if (diff === -1) return 'yesterday';
  return diff > 0 ? `in ${diff} days` : `${-diff} days ago`;
}

/** First letters for avatar fallbacks: "Ananya S." -> "AS" */
export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('') || 'Y';

/**
 * Flatten the light markdown an LLM likes to use (**bold**, `code`,
 * ## headings) into plain text, so chat bubbles never show stray
 * asterisks. Structure such as numbered lists is left alone.
 */
export const stripMarkdown = (text = '') =>
  String(text)
    .replace(/```\w*\n?/g, '')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/^[ \t]*#{1,6}[ \t]+/gm, '');
