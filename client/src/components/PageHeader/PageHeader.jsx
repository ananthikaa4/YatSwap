/**
 * PageHeader - the navy title band at the top of every page.
 * Also sets document.title so browser tabs and history are meaningful.
 *
 *   back  optional { to, label } - "← All journeys" link shown above the title
 */
import { useEffect } from 'react';
import { Link } from 'react-router-dom';

export default function PageHeader({ title, subtitle, actions, documentTitle, back }) {
  useEffect(() => {
    document.title = `${documentTitle || title} · YatSwap`;
  }, [title, documentTitle]);

  return (
    <header className="page-header">
      <div>
        {back && (
          <Link to={back.to} className="page-back">
            ← {back.label}
          </Link>
        )}
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}
