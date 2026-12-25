import React from 'react';
import { Link } from 'react-router-dom';
import HallPage, { PhotoHeader } from '../components/HallPage';
import Lamp, { LampGradients } from '../components/Lamp';
import Navbar from '../components/Navbar';

const SuccessPage = () => {
  return (
    <HallPage>
      <PhotoHeader><Navbar /></PhotoHeader>

      <main className="flex items-center justify-between gap-6 px-side pb-16 lg:gap-20">
        <div>
          <h1 className="font-display text-[clamp(2.5rem,6vw,6rem)] leading-[1.06] text-balance">YOU ARE IN!</h1>
          <p className="mt-4 max-w-[62ch] text-xl">Payment successful. Your seat at Freedom Ministry Academy has been secured.</p>

          <h2 className="mt-10 font-display text-2xl text-lamp">Next Steps:</h2>
          <p className="mt-2 max-w-[62ch]">
            We have sent a confirmation email to your inbox. It contains your receipt and further instructions.
          </p>

          <Link to="/" className="mt-10 inline-flex min-h-13 items-center border border-dim px-6 font-semibold transition-transform active:scale-[.97]">
            Back to Home
          </Link>
        </div>

        <LampGradients />
        <div className="hidden w-44 shrink-0 sm:block lg:mr-[8vw]"><Lamp on className="h-72 lg:h-96" /></div>
      </main>

      <footer className="px-side pb-10 text-base text-dim">
        <p>&copy; {new Date().getFullYear()} Freedom Ministry Academy.</p>
      </footer>
    </HallPage>
  );
};

export default SuccessPage;
