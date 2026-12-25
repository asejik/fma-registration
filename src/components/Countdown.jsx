import React, { useState, useEffect } from 'react';
import { nextCohort } from '../data/cohorts';

const Countdown = () => {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const cohort = nextCohort(now);
  const seconds = Math.max(0, Math.floor((Date.parse(cohort.startsAt) - now) / 1000));
  const parts = [
    ['Days', Math.floor(seconds / 86400)],
    ['Hours', Math.floor(seconds / 3600) % 24],
    ['Mins', Math.floor(seconds / 60) % 60],
    ['Secs', seconds % 60],
  ];

  return (
    <div className="w-full max-w-88">
      <p className="text-dim">{cohort.name.toUpperCase()} COHORT STARTS IN</p>
      <dl className="mt-1 grid grid-cols-4">
        {parts.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-base text-dim">{label}</dt>
            <dd className="font-display text-4xl tabular-nums">{String(value).padStart(2, '0')}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
};

export default Countdown;
