import React from 'react';
import HallPage from '../components/HallPage';
import Navbar from '../components/Navbar';
import Hero from '../components/Hero';
import InfoSection from '../components/InfoSection';

const LandingPage = () => {
  return (
    <HallPage>
      <Navbar />
      <main>
        <Hero />
        <InfoSection />
      </main>

      <footer className="px-side pb-10 text-base text-dim">
        <p>&copy; {new Date().getFullYear()} Freedom Ministry Academy | All rights reserved.</p>
      </footer>
    </HallPage>
  );
};

export default LandingPage;
