import React from 'react';
import { Link } from 'react-router-dom';
import HallPage, { MAIN_BUTTON, PhotoHeader, QUIET_BUTTON } from '../components/HallPage';
import Lamp, { LampGradients } from '../components/Lamp';
import Navbar from '../components/Navbar';

const NotFoundPage = () => (
  <HallPage>
    <PhotoHeader><Navbar /></PhotoHeader>

    <main className="flex items-center justify-between gap-6 px-side pb-16 lg:gap-20">
      <div>
        <h1 className="font-display text-[clamp(2.5rem,6vw,6rem)] leading-[1.06] text-balance">Page not found</h1>
        <p className="mt-4 max-w-[62ch] text-xl">Check the address, or open one of these pages.</p>

        <div className="mt-10 flex flex-wrap items-center gap-4">
          <Link to="/" className={MAIN_BUTTON}>Back to Home</Link>
          <Link to="/register" className={QUIET_BUTTON}>Register Now</Link>
          <Link to="/cbt/login" className={QUIET_BUTTON}>Participant Login</Link>
        </div>
      </div>

      <LampGradients />
      <div className="hidden w-44 shrink-0 sm:block lg:mr-[8vw]"><Lamp className="h-72 lg:h-96" /></div>
    </main>

    <footer className="px-side pb-10 text-base text-dim">
      <p>&copy; {new Date().getFullYear()} Freedom Ministry Academy.</p>
    </footer>
  </HallPage>
);

export default NotFoundPage;
