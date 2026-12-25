import React from 'react';
import { Link } from 'react-router-dom';
import logo from '../assets/images/fma-logo.webp';

const Navbar = () => {
  return (
    <nav className="absolute inset-x-0 top-0 z-50 flex items-center justify-between gap-4 px-side py-3 font-body text-lg text-cream">
      <Link to="/" className="flex items-center gap-3 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-lamp">
        <img src={logo} alt="FMA Logo" width="57" height="60" className="h-15 w-auto" />
        <span className="hidden font-display text-xl sm:block">FMA ACADEMY</span>
      </Link>

      <Link
        to="/register"
        className="inline-flex min-h-11 items-center font-semibold underline decoration-lamp decoration-2 underline-offset-8 hover:text-lamp focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-lamp"
      >
        Register Now
      </Link>
    </nav>
  );
};

export default Navbar;
