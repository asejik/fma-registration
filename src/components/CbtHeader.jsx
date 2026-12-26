import React from 'react';
import { PhotoHeader } from './HallPage';
import logo from '../assets/images/fma-logo.webp';

const CbtHeader = ({ title, subtitle, children }) => (
  <PhotoHeader>
    <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-4 px-side py-3">
      <div className="flex items-center gap-3">
        <img src={logo} alt="FMA Logo" width="57" height="60" className="h-15 w-auto" />
        <div className="text-base leading-tight sm:text-lg">
          {title && <p className="font-semibold">{title}</p>}
          {subtitle && <p className="text-base">{subtitle}</p>}
        </div>
      </div>
      {children}
    </div>
  </PhotoHeader>
);

export const CbtFooter = () => (
  <footer className="px-side pb-10 text-base text-dim">
    <p>Freedom Ministry Academy &copy; {new Date().getFullYear()}</p>
  </footer>
);

export default CbtHeader;
