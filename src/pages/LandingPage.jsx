import React from 'react';
import Navbar from '../components/Navbar';
import Hero from '../components/Hero';
import InfoSection from '../components/InfoSection';

const LandingPage = () => {
  return (
    <div className="relative min-h-svh bg-night font-body text-lg text-cream antialiased [&_:focus-visible]:outline-3 [&_:focus-visible]:outline-offset-4 [&_:focus-visible]:outline-lamp">
      <Navbar />
      <main>
        <Hero />
        <InfoSection />
      </main>

      <footer className="px-side pb-10 text-base text-dim">
        <p>&copy; {new Date().getFullYear()} Freedom Ministry Academy | All rights reserved.</p>
      </footer>
    </div>
  );
};

export default LandingPage;
