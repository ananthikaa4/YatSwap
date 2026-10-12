/**
 * BotWidget - the floating YatriBot assistant.
 *
 * Rendered once by AppLayout, so it is available on every signed-in page
 * and keeps its conversation while the user navigates. A circular launcher
 * sits in the bottom-right corner; on the first visit of a session a small
 * greeting bubble appears beside it, which can be dismissed.
 *
 * Replies come from the real backend (POST /api/bot/chat via useYatriBot).
 * When that call fails the panel shows the error with a Try again button -
 * it never invents PNR results, passengers or swaps.
 */
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import useYatriBot from '../../hooks/useYatriBot';
import { BERTH_LABELS } from '../../utils/constants';
import { stripMarkdown } from '../../utils/format';
import Avatar from '../Avatar/Avatar';
import Button from '../Button/Button';
import { IconBot, IconCross, IconFileText, IconSparkles } from '../Icons';
import './BotWidget.css';

const GREETED_KEY = 'yatswap.botGreeted';

/** Exact first-visit greeting. */
const GREETING = {
  title: "Hi, I'm YatriBot! 👋",
  prompt: 'Ask me something.',
};

const SUGGESTIONS = ['Find a berth swap', 'Check my PNR', 'How does swapping work?'];

/** Build the /requests/new URL for a swap suggestion from the bot. */
function suggestionUrl(s) {
  const p = new URLSearchParams();
  if (s.journey?.id) p.set('journey', s.journey.id);
  p.set('types', s.wantedBerthTypes.join(','));
  if (s.sameCoachOnly) p.set('sameCoach', 'true');
  p.set('womenOnly', String(Boolean(s.womenOnly)));
  if (s.reason) p.set('reason', s.reason);
  return `/requests/new?${p.toString()}`;
}

export default function BotWidget() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const bot = useYatriBot();

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [showGreeting, setShowGreeting] = useState(() => {
    try {
      return !sessionStorage.getItem(GREETED_KEY);
    } catch {
      return true;
    }
  });

  const launcherRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const loadedUsage = useRef(false);

  const dismissGreeting = () => {
    setShowGreeting(false);
    try {
      sessionStorage.setItem(GREETED_KEY, '1');
    } catch {
      /* ignore */
    }
  };

  const openPanel = () => {
    dismissGreeting();
    setOpen(true);
    if (!loadedUsage.current) {
      loadedUsage.current = true;
      bot.loadUsage();
    }
  };

  const closePanel = () => {
    setOpen(false);
    launcherRef.current?.focus();
  };

  // Focus the composer when the panel opens.
  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  // The greeting steps aside on its own so it never sits over the page for long.
  useEffect(() => {
    if (!showGreeting || open) return undefined;
    const timer = setTimeout(() => {
      setShowGreeting(false);
      try {
        sessionStorage.setItem(GREETED_KEY, '1');
      } catch {
        /* ignore */
      }
    }, 12000);
    return () => clearTimeout(timer);
  }, [showGreeting, open]);

  // Escape closes the panel from anywhere inside it.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') closePanel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // Keep the newest message in view.
  useEffect(() => {
    if (!open) return;
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [bot.messages, bot.sending, open]);

  const submit = (e) => {
    e.preventDefault();
    const text = input;
    setInput('');
    bot.send(text);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit(e);
    }
  };

  const empty = bot.messages.length === 0;
  const lowOnMessages = bot.usage && bot.usage.remaining <= 5;

  return (
    <div className={`botw ${open ? 'is-open' : ''}`}>
      {/* ---------- greeting bubble (first visit of the session) ---------- */}
      {showGreeting && !open && (
        <div className="botw-greeting">
          <button type="button" className="botw-greeting-open" onClick={openPanel}>
            <span className="botw-greeting-title">{GREETING.title}</span>
            <span className="botw-greeting-sub">{GREETING.prompt}</span>
          </button>
          <button
            type="button"
            className="botw-greeting-close"
            onClick={dismissGreeting}
            aria-label="Dismiss YatriBot greeting"
          >
            <IconCross size={14} />
          </button>
        </div>
      )}

      {/* ---------- panel ---------- */}
      {open && (
        <section
          className="botw-panel"
          id="yatribot-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby="botw-title"
        >
          <header className="botw-head">
            <span className="botw-head-avatar" aria-hidden="true"><IconBot size={22} /></span>
            <div className="botw-head-text">
              <h2 id="botw-title">YatriBot</h2>
              <p><span className="botw-dot" aria-hidden="true" />Online · replies instantly</p>
            </div>
            {!empty && (
              <button type="button" className="botw-head-btn" onClick={bot.clear} disabled={bot.sending}>
                New chat
              </button>
            )}
            <button
              type="button"
              className="botw-head-icon"
              onClick={closePanel}
              aria-label="Minimise YatriBot"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
          </header>

          <ol className="botw-list" ref={listRef} role="log" aria-live="polite" aria-label="Conversation">
            {empty && (
              <li className="botw-msg botw-assistant">
                <span className="botw-avatar" aria-hidden="true"><IconBot size={18} /></span>
                <div className="botw-bubble">
                  <p className="botw-bubble-title">{GREETING.title}</p>
                  <p>{GREETING.prompt}</p>
                </div>
              </li>
            )}

            {bot.messages.map((m, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <li key={i} className={`botw-msg botw-${m.role}`}>
                {m.role === 'assistant' ? (
                  <span className="botw-avatar" aria-hidden="true"><IconBot size={18} /></span>
                ) : (
                  <Avatar src={profile?.avatarUrl} name={profile?.displayName} size={28} />
                )}
                <div className="botw-bubble">
                  <span className="visually-hidden">{m.role === 'assistant' ? 'YatriBot said:' : 'You said:'}</span>
                  <p>{m.role === 'assistant' ? stripMarkdown(m.content) : m.content}</p>

                  {m.suggestion && (
                    <div className="botw-suggestion">
                      <p className="botw-suggestion-title">
                        <IconFileText size={14} /> Suggested swap request
                      </p>
                      <p className="botw-suggestion-line">
                        Wants {m.suggestion.wantedBerthTypes.map((t) => `${t} (${BERTH_LABELS[t] || t})`).join(', ')}
                      </p>
                      {m.suggestion.journey && (
                        <p className="botw-suggestion-line muted">{m.suggestion.journey.label}</p>
                      )}
                      <Button size="sm" variant="accent" onClick={() => navigate(suggestionUrl(m.suggestion))}>
                        Review &amp; create
                      </Button>
                      {!m.suggestion.journey && (
                        <p className="botw-suggestion-line muted">Add a confirmed journey first, then pick it on the next screen.</p>
                      )}
                    </div>
                  )}
                </div>
              </li>
            ))}

            {bot.sending && (
              <li className="botw-msg botw-assistant">
                <span className="botw-avatar" aria-hidden="true"><IconBot size={18} /></span>
                <div className="botw-bubble botw-typing" aria-label="YatriBot is typing">
                  <span /><span /><span />
                </div>
              </li>
            )}
          </ol>

          {bot.error && (
            <div className="botw-error" role="alert">
              <p>{bot.error}</p>
              {bot.canRetry && (
                <button type="button" onClick={bot.retry} disabled={bot.sending}>Try again</button>
              )}
            </div>
          )}

          {empty && !bot.sending && (
            <div className="botw-chips">
              <p className="botw-chips-label" id="botw-sugg">Try asking</p>
              <div className="botw-chips-row" role="group" aria-labelledby="botw-sugg">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" onClick={() => bot.send(s)} disabled={bot.outOfMessages}>
                    <IconSparkles size={13} /> {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          <form className="botw-form" onSubmit={submit} noValidate>
            <label htmlFor="botw-input" className="visually-hidden">Ask YatriBot</label>
            <textarea
              id="botw-input"
              ref={inputRef}
              rows={1}
              maxLength={bot.MAX_CHARS}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (bot.error) bot.setError('');
              }}
              onKeyDown={onKeyDown}
              placeholder={bot.outOfMessages ? 'Daily limit reached. Come back tomorrow.' : 'Ask me something…'}
              disabled={bot.outOfMessages}
              aria-describedby="botw-hint"
            />
            <button
              type="submit"
              className="botw-send"
              disabled={bot.sending || bot.outOfMessages || !input.trim()}
              aria-label="Send message"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M4 12l16-8-6 16-3-6-7-2z" />
              </svg>
            </button>
          </form>
          <p className="botw-hint" id="botw-hint">
            {lowOnMessages
              ? `${bot.usage.remaining} of ${bot.usage.limit} messages left today. Never share your PNR or phone number.`
              : 'Never share your PNR, phone or email. YatriBot never arranges paid swaps.'}
          </p>
        </section>
      )}

      {/* ---------- launcher ---------- */}
      <button
        type="button"
        className="botw-launcher"
        ref={launcherRef}
        onClick={() => (open ? closePanel() : openPanel())}
        aria-expanded={open}
        aria-controls="yatribot-panel"
        aria-label={open ? 'Minimise YatriBot assistant' : 'Open YatriBot assistant'}
      >
        {open ? <IconCross size={22} /> : <IconBot size={26} />}
      </button>
    </div>
  );
}
