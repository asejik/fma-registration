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

// One choice in a row of four. Put them in a <fieldset> with a <legend>.
export const CohortLamp = ({ name, on, onChange, disabled, children }) => (
  <label
    className={`group relative flex flex-col items-center pb-3 text-center transition-colors duration-250 has-focus-visible:outline-3 has-focus-visible:outline-lamp
      ${on ? 'text-white' : 'text-dim'} ${disabled ? 'pointer-events-none' : 'cursor-pointer'}`}
  >
    <input type="radio" name="cohort" value={name} checked={on} onChange={onChange} disabled={disabled} className="sr-only" />
    <Lamp on={on} className="h-44 lg:h-64" />
    {children}
  </label>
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
