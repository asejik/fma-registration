import React from 'react';
import hall from '../assets/images/hall.webp';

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
