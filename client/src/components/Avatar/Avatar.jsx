/**
 * Avatar - profile photo from Supabase Storage, or initials as a fallback.
 */
import { useState } from 'react';
import { initials } from '../../utils/format';
import './Avatar.css';

export default function Avatar({ src, name = '', size = 40 }) {
  const [failed, setFailed] = useState(false);
  const style = { width: size, height: size, fontSize: size * 0.4 };

  if (src && !failed) {
    return <img className="avatar" src={src} alt={name ? `${name}'s profile photo` : 'Profile photo'} style={style} onError={() => setFailed(true)} />;
  }
  return (
    <span className="avatar avatar-fallback" style={style} role="img" aria-label={name || 'Profile'}>
      {initials(name)}
    </span>
  );
}
