import React from 'react';
import hall from '../assets/images/hall.webp';

// The red button is for the main action of a page, the outlined one for everything else.
export const MAIN_BUTTON = 'inline-flex min-h-15 cursor-pointer items-center justify-center gap-2 bg-brand px-6 py-2 text-xl font-semibold text-white transition-transform active:scale-[.98] disabled:cursor-default disabled:opacity-60';
export const QUIET_BUTTON = 'inline-flex min-h-13 cursor-pointer items-center justify-center gap-2 border border-dim px-6 font-semibold transition-transform active:scale-[.97] disabled:cursor-default disabled:opacity-40';

// Page background, text styles and focus outline of the Hall design (docs/DESIGN.md).
const HallPage = ({ children }) => (
  <div className="relative min-h-svh bg-night font-body text-lg text-cream antialiased [&_:focus-visible]:outline-3 [&_:focus-visible]:outline-offset-4 [&_:focus-visible]:outline-lamp">
    {children}
  </div>
);

export const PhotoHeader = ({ children }) => (
  <header className="relative h-60 lg:h-80">
    <img src={hall} alt="" className="size-full object-cover object-[50%_78%]" />
    <div className="absolute inset-0 bg-linear-to-b from-night/80 via-night/20 to-night" />
    {children}
  </header>
);

export default HallPage;
