import React from 'react';
import { Link } from 'react-router-dom';
import Countdown from './Countdown';
import { COHORTS, REGISTRATION_OPENS, registrationStatus } from '../data/cohorts';
import hall from '../assets/images/hall.webp';

const Hero = () => {
  const statuses = COHORTS.map((c) => registrationStatus(c));

  return (
    <section>
      <div className="relative h-[52svh] lg:h-[50svh]">
        <img src={hall} alt="A teacher standing among several hundred students in the academy hall" fetchPriority="high" className="size-full object-cover object-[50%_78%]" />
        <div className="absolute inset-0 bg-linear-to-b from-night/70 via-transparent via-30% to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-2/5 bg-linear-to-t from-night to-transparent" />
      </div>

      <div className="grid gap-8 px-side pt-4 pb-18 lg:grid-cols-[1.7fr_1fr] lg:items-end lg:gap-16">
        <div>
          <p className="font-display text-xl text-lamp">FREEDOM MINISTRY ACADEMY</p>
          <h1 className="mt-3 font-display text-[clamp(2.5rem,6vw,6rem)] leading-[1.06] text-balance">POTENTIAL BECOMES PURPOSE</h1>
        </div>
        <div className="grid justify-items-start gap-6">
          <p className="text-xl text-balance">Join the next generation of Kingdom leaders.</p>
          <Countdown />
          {statuses.includes('open') ? (
            <Link to="/register" className="inline-flex min-h-13 items-center bg-brand px-6 font-semibold text-white transition-transform active:scale-[.97]">
              Register Now
            </Link>
          ) : (
            <p className="text-lamp">{statuses.includes('upcoming') ? `Registration opens ${REGISTRATION_OPENS}` : 'Registration Closed'}</p>
          )}
        </div>
      </div>
    </section>
  );
};

export default Hero;
