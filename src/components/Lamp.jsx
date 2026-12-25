import React from 'react';

// One of the hall's wall lamps: light goes up and down from a small box.
// Render <LampGradients /> once on every page that shows lamps.
const Lamp = ({ on, className }) => (
  <svg viewBox="0 0 120 260" aria-hidden="true" className={`w-full max-w-44 ${className}`}>
    <g className={`transition-opacity duration-250 ${on ? 'opacity-100' : 'opacity-10 group-hover:opacity-40'}`}>
      <path d="M60 124 14 0h92z" fill="url(#lamp-up)" />
      <path d="M60 136 14 260h92z" fill="url(#lamp-down)" />
    </g>
    <rect x="49" y="123" width="22" height="14" rx="2" className={on ? 'fill-lamp' : 'fill-dim/40'} />
  </svg>
);

const LampLight = ({ id, up }) => (
  <linearGradient id={id} x1="0" x2="0" y1={up ? 1 : 0} y2={up ? 0 : 1}>
    <stop stopColor="var(--color-lamp)" />
    <stop offset=".35" stopColor="#d79a4a" stopOpacity=".55" />
    <stop offset="1" stopColor="#d79a4a" stopOpacity="0" />
  </linearGradient>
);

export const LampGradients = () => (
  <svg width="0" height="0" aria-hidden="true" className="absolute">
    <defs><LampLight id="lamp-up" up /><LampLight id="lamp-down" /></defs>
  </svg>
);

export default Lamp;
