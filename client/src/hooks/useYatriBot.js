/**
 * useYatriBot - conversation state for the YatriBot assistant.
 *
 * Shared by the floating assistant (components/BotWidget) and the full
 * YatriBot page so both talk to the same endpoint, keep the same history
 * and show the same daily-usage counter.
 *
 *   POST /api/bot/chat  { messages: [{ role, content }] }
 *     -> { reply, suggestion, source, usage: { used, limit, remaining } }
 *   GET  /api/bot/usage -> { used, limit, remaining }
 *
 * History is kept in sessionStorage (this tab only) so minimising the panel
 * or moving between pages never loses the conversation. Messages flagged
 * `local` are UI-only (greetings) and are never sent to the server.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { botApi } from '../api/endpoints';
import { getErrorMessage } from '../api/client';
import useApi from './useApi';

const STORAGE_KEY = 'yatswap.botHistory';
const MAX_CHARS = 1000;
/** The server accepts at most 30 messages and itself keeps the last 10. */
const MAX_SENT = 20;

const load = () => {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};

export default function useYatriBot() {
  const [messages, setMessages] = useState(load);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [usage, setUsage] = useState(null);

  // Usage is fetched on demand (when the panel first opens), not on page load.
  const usageQ = useApi(() => botApi.usage(), [], { immediate: false });

  // retry() needs the latest list without re-creating the callback.
  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  useEffect(() => {
    if (usageQ.data) setUsage(usageQ.data);
  }, [usageQ.data]);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30)));
    } catch {
      /* storage full or blocked - the conversation still works in memory */
    }
  }, [messages]);

  const ask = useCallback(async (history) => {
    setSending(true);
    setError('');
    try {
      const payload = history
        .filter((m) => !m.local)
        .slice(-MAX_SENT)
        .map(({ role, content }) => ({ role, content }));
      if (!payload.length) return;
      const data = await botApi.chat(payload);
      setMessages((m) => [
        ...m,
        { role: 'assistant', content: data.reply, suggestion: data.suggestion, source: data.source },
      ]);
      if (data.usage) setUsage(data.usage);
    } catch (err) {
      setError(getErrorMessage(err));
      if (err.response?.status === 429) usageQ.reload();
    } finally {
      setSending(false);
    }
  }, [usageQ]);

  /** Add the user's message and ask for a reply. */
  const send = useCallback(async (text) => {
    const content = String(text || '').trim();
    if (!content) {
      setError('Type a question first.');
      return;
    }
    if (content.length > MAX_CHARS) {
      setError(`Please keep questions under ${MAX_CHARS} characters.`);
      return;
    }
    const next = [...messagesRef.current, { role: 'user', content }];
    setMessages(next);
    await ask(next);
  }, [ask]);

  /** Ask again after a failure - the user's message is still the last one. */
  const retry = useCallback(() => {
    const history = messagesRef.current;
    if (history.length && history[history.length - 1].role === 'user') return ask(history);
    return undefined;
  }, [ask]);

  const clear = useCallback(() => {
    setMessages([]);
    setError('');
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }, []);

  const canRetry = Boolean(error) && messages.length > 0 && messages[messages.length - 1].role === 'user';

  return {
    messages,
    setMessages,
    sending,
    error,
    setError,
    usage,
    usageError: usageQ.error,
    loadUsage: usageQ.reload,
    outOfMessages: Boolean(usage && usage.remaining <= 0),
    canRetry,
    send,
    retry,
    clear,
    MAX_CHARS,
  };
}
