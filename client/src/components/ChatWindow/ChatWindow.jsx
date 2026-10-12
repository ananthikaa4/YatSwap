/**
 * ChatWindow - masked chat for one match.
 *
 * Data flow:
 *  1. load the full history once (GET /matches/:id/messages)
 *  2. every 4 s poll with ?after=<last message time> and APPEND new ones
 *  3. send with POST; the server rejects phone numbers / payment talk (422)
 *
 * When a new SYSTEM message arrives (someone accepted, confirmed...) the
 * parent is told through `onSystemMessage`, so it can refresh the match.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { matchesApi } from '../../api/endpoints';
import { getErrorMessage } from '../../api/client';
import usePolling from '../../hooks/usePolling';
import ChatBubble from '../ChatBubble/ChatBubble';
import Button from '../Button/Button';
import Loader from '../Loader/Loader';
import ErrorMessage from '../ErrorMessage/ErrorMessage';
import { IconLock } from '../Icons';
import './ChatWindow.css';

const POLL_MS = 4000;
const MAX = 500;

export default function ChatWindow({ matchId, myUserId, viewerLanguage, onSystemMessage }) {
  const [messages, setMessages] = useState([]);
  const [canSend, setCanSend] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [text, setText] = useState('');
  const [sendError, setSendError] = useState('');
  const [sending, setSending] = useState(false);

  const listRef = useRef(null);
  const lastAt = useRef(null);
  const stickToBottom = useRef(true);

  /** Merge new messages without duplicates (a sent message may also arrive via polling). */
  const append = useCallback(
    (incoming) => {
      if (!incoming.length) return;
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const fresh = incoming.filter((m) => !seen.has(m.id));
        return fresh.length ? [...prev, ...fresh] : prev;
      });
      lastAt.current = incoming[incoming.length - 1].createdAt;
      if (incoming.some((m) => m.isSystem)) onSystemMessage?.();
    },
    [onSystemMessage]
  );

  // 1. initial history
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    matchesApi
      .messages(matchId)
      .then((data) => {
        if (cancelled) return;
        setMessages(data.messages);
        setCanSend(data.canSend);
        lastAt.current = data.messages.at(-1)?.createdAt || null;
      })
      .catch((err) => !cancelled && setLoadError(getErrorMessage(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [matchId]);

  // 2. AJAX polling for new messages
  const poll = useCallback(async () => {
    try {
      const data = await matchesApi.messages(matchId, lastAt.current);
      setCanSend(data.canSend);
      append(data.messages);
    } catch {
      /* transient network errors are ignored; the next tick retries */
    }
  }, [matchId, append]);
  usePolling(poll, POLL_MS, !loading && !loadError);

  // Auto-scroll to the newest message unless the user scrolled up to read.
  useEffect(() => {
    const el = listRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const handleScroll = () => {
    const el = listRef.current;
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60;
  };

  // 3. send
  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) {
      setSendError('Type a message first');
      return;
    }
    if (trimmed.length > MAX) {
      setSendError(`Keep it under ${MAX} characters`);
      return;
    }

    setSending(true);
    setSendError('');
    try {
      const message = await matchesApi.send(matchId, trimmed);
      stickToBottom.current = true;
      append([message]);
      setText('');
    } catch (err) {
      setSendError(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  // Enter sends, Shift+Enter adds a new line.
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  return (
    <section className="chat" aria-label="Masked chat">
      <header className="chat-head">
        <h2 className="chat-title">Chat</h2>
        <span className="chat-privacy" title="Only masked names are shown. Phone numbers and payments are blocked.">
          <IconLock size={12} style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: 4 }} />Masked · refreshes every {POLL_MS / 1000}s
        </span>
      </header>

      {loading && <Loader inline label="Loading messages…" />}
      <ErrorMessage title="Chat unavailable" message={loadError} />

      {!loading && !loadError && (
        <ol className="chat-list" ref={listRef} onScroll={handleScroll} role="log" aria-live="polite" aria-relevant="additions">
          {messages.length === 0 && <li className="chat-empty">No messages yet. Say namaste!</li>}
          {messages.map((m) => (
            <ChatBubble
              key={m.id}
              message={m}
              mine={!m.isSystem && String(m.sender?.id || m.sender?._id) === String(myUserId)}
              viewerLanguage={viewerLanguage}
              onTranslate={async (msg) => (await matchesApi.translate(matchId, msg.id)).text}
            />
          ))}
        </ol>
      )}

      {canSend ? (
        <form className="chat-form" onSubmit={handleSubmit} noValidate>
          <label htmlFor={`chat-input-${matchId}`} className="visually-hidden">Message</label>
          <textarea
            id={`chat-input-${matchId}`}
            className="chat-input"
            rows={2}
            maxLength={MAX}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (sendError) setSendError('');
            }}
            onKeyDown={handleKeyDown}
            placeholder="Write a message… (Enter to send)"
            aria-invalid={Boolean(sendError)}
            aria-describedby={`chat-hint-${matchId}`}
          />
          <Button type="submit" loading={sending}>Send</Button>
          <p id={`chat-hint-${matchId}`} className={`chat-hint ${sendError ? 'is-error' : ''}`} role={sendError ? 'alert' : undefined}>
            {sendError || `${text.length}/${MAX} · Don't share phone numbers. Never pay for a swap.`}
          </p>
        </form>
      ) : (
        !loading && !loadError && <p className="chat-closed">Chat is read-only for this match.</p>
      )}
    </section>
  );
}
