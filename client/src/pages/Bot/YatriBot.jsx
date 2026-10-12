/**
 * YatriBot - the full-page view of the assistant.
 *
 * The floating assistant in the app shell (components/BotWidget) is the
 * main way in; this page is the roomy version for longer conversations.
 * Both share useYatriBot, so the conversation and the daily counter are
 * the same wherever you open it.
 *
 * The browser never talks to Groq: it POSTs the conversation to
 * /api/bot/chat and the Express server adds the system prompt, strips
 * personal data and calls Groq with the secret key.
 *
 * If the reply carries a `suggestion`, a confirmation card offers to open
 * /requests/new pre-filled with it (query-string data binding).
 */
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import useYatriBot from '../../hooks/useYatriBot';
import { BERTH_LABELS, LANGUAGES } from '../../utils/constants';
import { stripMarkdown } from '../../utils/format';
import PageHeader from '../../components/PageHeader/PageHeader';
import Button from '../../components/Button/Button';
import Avatar from '../../components/Avatar/Avatar';
import ErrorMessage from '../../components/ErrorMessage/ErrorMessage';
import { IconBot, IconFileText } from '../../components/Icons';
import '../../components/Card/Card.css';
import '../../components/TrustBadge/TrustBadge.css';
import './YatriBot.css';

const QUICK_PROMPTS = [
  'What do LB, MB, UB, SL and SU mean?',
  'What is the difference between RAC and WL?',
  'I am a senior citizen and need a lower berth',
  'How does a chain swap work?',
  'How is my trust score calculated?',
  'Can I sell my ticket here?',
];

/** Build the /requests/new URL for a suggestion. */
function suggestionUrl(s) {
  const p = new URLSearchParams();
  if (s.journey?.id) p.set('journey', s.journey.id);
  p.set('types', s.wantedBerthTypes.join(','));
  if (s.sameCoachOnly) p.set('sameCoach', 'true');
  p.set('womenOnly', String(Boolean(s.womenOnly)));
  if (s.reason) p.set('reason', s.reason);
  return `/requests/new?${p.toString()}`;
}

export default function YatriBot() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const bot = useYatriBot();
  const [input, setInput] = useState('');
  const listRef = useRef(null);

  // This page shows the usage meter, so load it straight away.
  useEffect(() => {
    bot.loadUsage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [bot.messages, bot.sending]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const text = input;
    setInput('');
    bot.send(text);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const languageLabel = LANGUAGES.find((l) => l.value === profile.language)?.label || 'English';
  const { usage, outOfMessages } = bot;
  const firstName = profile.maskedName.split(' ')[0];

  return (
    <>
      <PageHeader
        title="YatriBot"
        subtitle={`Your travel assistant. Replies in ${languageLabel} (change it in Profile).`}
        actions={<Button variant="subtle" onClick={bot.clear} disabled={bot.sending || !bot.messages.length}>New conversation</Button>}
      />

      <div className="bot-layout">
        <section className="bot-chat" aria-label="Conversation with YatriBot">
          <ol className="bot-list" ref={listRef} role="log" aria-live="polite">
            {bot.messages.length === 0 && (
              <li className="bot-msg bot-assistant">
                <span className="bot-avatar" aria-hidden="true"><IconBot size={20} /></span>
                <div className="bot-bubble">
                  <p>
                    Namaste {firstName}! I am YatriBot. Ask me about berth codes, RAC/WL, how swaps
                    work, or tell me which berth you need and I will draft a swap request for you.
                  </p>
                </div>
              </li>
            )}

            {bot.messages.map((m, i) => (
              // eslint-disable-next-line react/no-array-index-key
              <li key={i} className={`bot-msg bot-${m.role}`}>
                {m.role === 'assistant' ? (
                  <span className="bot-avatar" aria-hidden="true"><IconBot size={20} /></span>
                ) : (
                  <Avatar src={profile.avatarUrl} name={profile.displayName} size={32} />
                )}
                <div className="bot-bubble">
                  <span className="visually-hidden">{m.role === 'assistant' ? 'YatriBot said:' : 'You said:'}</span>
                  <p>{m.role === 'assistant' ? stripMarkdown(m.content) : m.content}</p>

                  {m.suggestion && (
                    <aside className="suggestion" aria-label="Suggested swap request">
                      <p className="suggestion-title"><IconFileText size={16} /> Suggested swap request</p>
                      <dl>
                        <div>
                          <dt>Wants</dt>
                          <dd>{m.suggestion.wantedBerthTypes.map((t) => `${t} (${BERTH_LABELS[t]})`).join(', ')}</dd>
                        </div>
                        {m.suggestion.journey && (
                          <div>
                            <dt>Journey</dt>
                            <dd>{m.suggestion.journey.label}</dd>
                          </div>
                        )}
                        <div>
                          <dt>Options</dt>
                          <dd>
                            {[m.suggestion.sameCoachOnly && 'same coach only', m.suggestion.womenOnly && 'women only'].filter(Boolean).join(', ') || 'none'}
                          </dd>
                        </div>
                      </dl>
                      <div className="suggestion-actions">
                        <Button size="sm" variant="accent" onClick={() => navigate(suggestionUrl(m.suggestion))}>
                          Review &amp; create request
                        </Button>
                      </div>
                      {!m.suggestion.journey && <p className="small muted">Add a confirmed journey first, then pick it on the next screen.</p>}
                    </aside>
                  )}
                </div>
              </li>
            ))}

            {bot.sending && (
              <li className="bot-msg bot-assistant">
                <span className="bot-avatar" aria-hidden="true"><IconBot size={20} /></span>
                <div className="bot-bubble bot-typing" aria-label="YatriBot is typing">
                  <span /><span /><span />
                </div>
              </li>
            )}
          </ol>

          <form className="bot-form" onSubmit={handleSubmit} noValidate>
            <label htmlFor="bot-input" className="visually-hidden">Ask YatriBot</label>
            <textarea
              id="bot-input"
              rows={2}
              maxLength={bot.MAX_CHARS}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (bot.error) bot.setError('');
              }}
              onKeyDown={handleKeyDown}
              placeholder={outOfMessages ? 'Daily limit reached. Come back tomorrow.' : 'Ask anything about your journey… (Enter to send)'}
              disabled={outOfMessages}
              aria-describedby="bot-hint"
            />
            <Button type="submit" loading={bot.sending} disabled={outOfMessages}>Send</Button>
          </form>
          <p id="bot-hint" className="bot-hint">
            Don’t share your PNR, phone or email. YatriBot never arranges ticket transfers or paid swaps.
          </p>
          <ErrorMessage
            title="YatriBot couldn’t answer"
            message={bot.error}
            onRetry={bot.canRetry ? bot.retry : undefined}
          />
        </section>

        <aside className="stack" aria-label="YatriBot help">
          <div className="card">
            <h2 className="card-title" style={{ marginBottom: 12 }}>Try asking</h2>
            <ul className="quick-prompts">
              {QUICK_PROMPTS.map((q) => (
                <li key={q}>
                  <button type="button" onClick={() => bot.send(q)} disabled={bot.sending || outOfMessages}>
                    {q}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="card">
            <h2 className="card-title" style={{ marginBottom: 8 }}>Today’s messages</h2>
            {usage ? (
              <>
                <meter className="trust-meter" min="0" max={usage.limit} low={usage.limit * 0.7} high={usage.limit * 0.9} optimum="0" value={usage.used}>
                  {usage.used} of {usage.limit}
                </meter>
                <p className="small muted" style={{ marginTop: 8 }}>
                  {usage.used} of {usage.limit} used · {usage.remaining} left
                </p>
              </>
            ) : (
              <p className="small muted">{bot.usageError || 'Loading…'}</p>
            )}
          </div>

          <div className="notice notice-info">
            <p>For official rules, refunds or complaints use <a href="https://www.irctc.co.in" target="_blank" rel="noreferrer">IRCTC</a> or call <a href="tel:139">139</a>.</p>
          </div>
        </aside>
      </div>
    </>
  );
}
