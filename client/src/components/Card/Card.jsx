/**
 * Card - the basic surface. Optional header with title + actions.
 * `as` lets callers choose the semantic element (article, section ...).
 */
import './Card.css';

export default function Card({ as: Tag = 'section', title, subtitle, actions, children, className = '', headingLevel = 2, ...rest }) {
  const Heading = `h${headingLevel}`;
  return (
    <Tag className={`card ${className}`} {...rest}>
      {(title || actions) && (
        <header className="card-header">
          <div>
            {title && <Heading className="card-title">{title}</Heading>}
            {subtitle && <p className="card-subtitle">{subtitle}</p>}
          </div>
          {actions && <div className="card-actions">{actions}</div>}
        </header>
      )}
      {children}
    </Tag>
  );
}
