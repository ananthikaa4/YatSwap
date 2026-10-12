/**
 * Button - the one button used everywhere.
 *
 * Renders a <Link> when `to` is given, an <a> when `href` is given,
 * otherwise a real <button>.
 * `loading` disables the button and shows a spinner so forms can't be
 * double-submitted.
 */
import { Link } from 'react-router-dom';
import './Button.css';

export default function Button({
  children,
  variant = 'primary', // primary | accent | ghost | danger | subtle
  size = 'md', // sm | md | lg
  block = false,
  loading = false,
  to,
  href,
  type = 'button',
  className = '',
  disabled,
  ...rest
}) {
  const classes = ['btn', `btn-${variant}`, `btn-${size}`, block && 'btn-block', className]
    .filter(Boolean)
    .join(' ');

  if (to) {
    return (
      <Link to={to} className={classes} {...rest}>
        {children}
      </Link>
    );
  }

  // External / tel: / mailto: links that should look like buttons.
  if (href) {
    return (
      <a href={href} className={classes} {...rest}>
        {children}
      </a>
    );
  }

  return (
    <button type={type} className={classes} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading && <span className="btn-spinner" aria-hidden="true" />}
      <span>{children}</span>
    </button>
  );
}
