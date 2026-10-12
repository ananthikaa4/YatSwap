/**
 * ChatBubble - one message. Three looks:
 *   mine    right-aligned, primary colour
 *   theirs  left-aligned with the sender's masked name + avatar
 *   system  centred notice from YatSwap
 *
 * Messages written in another language get a "Translate" button that asks
 * the server (Groq) for a translation into the reader's language.
 */
import { useState } from 'react';
import Avatar from '../Avatar/Avatar';
import { LANGUAGES } from '../../utils/constants';
import { getErrorMessage } from '../../api/client';
import './ChatBubble.css';

const timeFmt = new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit' });
/** English name of a language: "தமிழ் (Tamil)" -> "Tamil", "English" -> "English". */
const langName = (code) => {
  const label = LANGUAGES.find((l) => l.value === code)?.label || code;
  return label.match(/\(([^)]+)\)/)?.[1] || label;
};

export default function ChatBubble({ message, mine, viewerLanguage, onTranslate }) {
  const cached = message.translations?.[viewerLanguage];
  const [translation, setTranslation] = useState(cached || '');
  const [showing, setShowing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const time = timeFmt.format(new Date(message.createdAt));

  if (message.isSystem) {
    return (
      <li className="bubble-row bubble-system">
        <p className="bubble">
          <span className="visually-hidden">YatSwap notice: </span>
          {message.text}
        </p>
      </li>
    );
  }

  const foreign = !mine && message.language && viewerLanguage && message.language !== viewerLanguage;

  const handleTranslate = async () => {
    if (translation) {
      setShowing((s) => !s);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const text = await onTranslate(message);
      setTranslation(text);
      setShowing(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={`bubble-row ${mine ? 'bubble-mine' : 'bubble-theirs'}`}>
      {!mine && <Avatar src={message.sender?.avatarUrl} name={message.sender?.maskedName} size={30} />}
      <div className="bubble">
        {!mine && <span className="bubble-author">{message.sender?.maskedName}</span>}
        <p className="bubble-text" lang={message.language}>{message.text}</p>
        {showing && translation && (
          <p className="bubble-translation" lang={viewerLanguage}>
            <span className="visually-hidden">Translation: </span>
            {translation}
          </p>
        )}
        {error && <p className="bubble-error" role="alert">{error}</p>}
        <span className="bubble-meta">
          {foreign && onTranslate && (
            <button type="button" className="bubble-translate" onClick={handleTranslate} disabled={busy} aria-pressed={showing}>
              {busy ? 'Translating…' : showing ? 'Show original only' : `Translate from ${langName(message.language)}`}
            </button>
          )}
          {foreign && !onTranslate && <span className="bubble-lang">{langName(message.language)} · </span>}
          <time dateTime={message.createdAt}>{time}</time>
        </span>
      </div>
    </li>
  );
}
