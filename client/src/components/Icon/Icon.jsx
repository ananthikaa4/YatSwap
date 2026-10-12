import React from 'react';
import * as Icons from '../Icons.jsx';

/**
 * Reusable Icon component - stroke=currentColor, fill=none, stroke-width=1.5.
 * Crisp thin outline icons on dark/light surfaces. Zero emojis.
 */
export default function Icon({ name, size = 20, className = '', ...props }) {
  const IconComponent = Icons[name] || Icons[`Icon${name}`] || Icons.IconSparkles;
  return <IconComponent size={size} className={className} {...props} />;
}

export * from '../Icons.jsx';
