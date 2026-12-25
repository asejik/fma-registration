import React, { useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { COHORTS, REGISTRATION_OPENS, registrationStatus } from '../data/cohorts';
import teaching from '../assets/images/teaching.webp';
import students from '../assets/images/students.webp';

const HEADING = 'font-display text-[clamp(1.875rem,4vw,3.25rem)] leading-[1.1] text-balance';
const BUTTON = 'inline-flex min-h-13 cursor-pointer items-center px-6 font-semibold transition-transform active:scale-[.97]';

// One of the hall's wall lamps: light goes up and down from a small box.
const Lamp = ({ on }) => (
  <svg viewBox="0 0 120 260" aria-hidden="true" className="h-[clamp(11rem,26vw,19rem)] w-full max-w-44">
    <g className={`transition-opacity duration-250 ${on ? 'opacity-100' : 'opacity-10 group-hover:opacity-40'}`}>
      <path d="M60 124 14 0h92z" fill="url(#lamp-up)" />
      <path d="M60 136 14 260h92z" fill="url(#lamp-down)" />
    </g>
    <rect x="49" y="123" width="22" height="14" rx="2" className={on ? 'fill-lamp' : 'fill-dim/40'} />
  </svg>
);

const LampLight = ({ id, up }) => (
  <linearGradient id={id} x1="0" x2="0" y1={up ? 1 : 0} y2={up ? 0 : 1}>
    <stop stopColor="var(--color-lamp)" />
    <stop offset=".35" stopColor="#d79a4a" stopOpacity=".55" />
    <stop offset="1" stopColor="#d79a4a" stopOpacity="0" />
  </linearGradient>
);

const InfoSection = () => {
  const statuses = COHORTS.map((c) => registrationStatus(c));
  const [selected, setSelected] = useState(() => Math.max(0, statuses.findIndex((s) => s !== 'closed')));
  const brief = useRef(null);
  const cohort = COHORTS[selected];
  const status = statuses[selected];

  return (
    <>
      <section className="bg-wall px-side py-18">
        <h2 id="cohorts" className={HEADING}>LAGOS, UK, ILORIN &amp; ABUJA 2027</h2>
        <p className="mt-3 text-xl text-balance">Four locations. One mandate. Get ready.</p>

        <svg width="0" height="0" aria-hidden="true" className="absolute">
          <defs><LampLight id="lamp-up" up /><LampLight id="lamp-down" /></defs>
        </svg>
        <div role="group" aria-labelledby="cohorts" className="my-8 grid grid-cols-4">
          {COHORTS.map((c, i) => (
            <button key={c.name} type="button" aria-pressed={i === selected} onClick={() => setSelected(i)} className={`group flex cursor-pointer flex-col items-center pb-3 transition-colors duration-250 ${i === selected ? 'text-white' : 'text-dim'}`}>
              <Lamp on={i === selected} />
              <span className="font-display text-[clamp(1.125rem,3vw,2.25rem)] leading-tight">{c.name.toUpperCase()}</span>
              <span className="text-base">{c.dates.split(' ')[0]}</span>
            </button>
          ))}
        </div>

        <div aria-live="polite" className="grid gap-6 lg:grid-cols-[2fr_1fr_auto] lg:items-end lg:gap-16">
          <div>
            <p className="text-lamp">COHORT 0{selected + 1}</p>
            <h3 className="font-display text-3xl">{cohort.name === 'UK' ? 'UNITED KINGDOM' : cohort.name.toUpperCase()}</h3>
            <p className="mt-4 text-base text-dim">Dates</p>
            <p className="font-display text-[clamp(1.625rem,4vw,3.25rem)] leading-tight">{cohort.dates}</p>
          </div>
          <div>
            <p className="text-base text-dim">Schedule</p>
            <p>{cohort.schedule}</p>
          </div>
          {status === 'open' ? (
            <Link to={`/register?cohort=${cohort.name}`} className={`${BUTTON} justify-self-start bg-brand text-white`}>Register for {cohort.name}</Link>
          ) : (
            <p className={status === 'closed' ? 'text-dim' : 'text-lamp'}>{status === 'closed' ? 'Registration Closed' : `Registration opens ${REGISTRATION_OPENS}`}</p>
          )}
        </div>
      </section>

      <section>
        <div className="relative h-[clamp(16rem,46vw,38rem)]">
          <img src={students} alt="Students in the front rows listening during a class" loading="lazy" className="size-full object-cover object-[30%_40%]" />
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-linear-to-t from-night to-transparent" />
        </div>
        <div className="px-side pt-4">
          <h2 className={HEADING}>INTENTIONAL PREPARATION</h2>
          <p className="mt-3 text-xl text-balance">6 Days of intensive spiritual training.</p>
        </div>
      </section>

      <section className="grid gap-10 px-side py-20 lg:grid-cols-2 lg:items-center lg:gap-20">
        <img src={teaching} alt="A teacher speaking to students seated in the front rows" loading="lazy" className="aspect-4/3 w-full object-cover object-[12%_50%]" />
        <div>
          <p className="font-display text-xl text-lamp">THE BRIEF</p>
          <h2 className={`mt-3 ${HEADING}`}>WHERE POTENTIAL BECOMES PURPOSE</h2>
          <p className="mt-6 mb-8 max-w-[62ch]">
            Welcome to <strong className="font-semibold text-white">FREEDOM MINISTRY ACADEMY</strong>, a place where divine purpose meets intentional preparation. This is more than a class, more than a program, and more than a gathering of believers - it is a spiritual training ground where God shapes men and women for Kingdom assignment...
          </p>
          <button type="button" onClick={() => brief.current.showModal()} className={`${BUTTON} border border-dim`}>Read Full Brief</button>
        </div>
      </section>

      <section className="px-side pb-16">
        <p>{statuses.every((s) => s === 'closed') ? 'Registration is now closed for all cohorts. For general enquiries:' : 'Have questions? Call for enquiries:'}</p>
        <a href="tel:+2347032566946" className="inline-flex min-h-11 items-center font-display text-3xl hover:text-lamp">0703 256 6946</a>
      </section>

      <dialog
        ref={brief}
        aria-labelledby="brief-title"
        onClick={(e) => e.target === brief.current && brief.current.close()}
        className="m-auto max-h-[85svh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto overscroll-contain bg-wall text-cream backdrop:bg-black/80"
      >
        <div className="p-6 sm:p-10">
          <div className="flex items-center justify-between gap-4">
            <h2 id="brief-title" className="font-display text-3xl">THE BRIEF</h2>
            <button type="button" aria-label="Close" onClick={() => brief.current.close()} className="-mr-2 grid size-11 cursor-pointer place-items-center"><X size={24} /></button>
          </div>
          <div className="my-6 space-y-5">
            <p>
              Welcome to <strong className="font-semibold text-white">FREEDOM MINISTRY ACADEMY</strong>, a place where divine purpose meets intentional preparation. This is more than a class, more than a program, and more than a gathering of believers - it is a spiritual training ground where God shapes men and women for Kingdom assignment.
            </p>
            <p>
              In order for us to fulfil everything that God has ordained for us, a great sense of intentionality has to be engaged. Throughout Scripture, every man God used greatly was first formed privately before being revealed publicly. Moses had his wilderness, David had his fields, Paul had Arabia, and even Jesus was prepared for thirty years for a three-and-a-half-year ministry. <strong className="font-semibold text-white">Preparation is God's pattern</strong>, and training is His system for raising vessels that can carry His power, His wisdom, and His agenda.
            </p>
            <p>
              Freedom Ministry Academy exists to equip, refine, and activate believers who sense a calling - whether into the five-fold ministry, leadership, or simply deeper service in the house of God. Here, we learn not just to work for God, but to walk with God and function with spiritual intelligence.
            </p>
            <p>
              In this atmosphere, you will be stretched, challenged, instructed, and transformed. You will grow in doctrine, discipline, character, and ministry skill. You will interact with the Scriptures, the Spirit, and seasoned teachers who are committed to raising you into the fullness of God's call over your life.
            </p>
            <p>
              We believe that an equipped Christian is an effective Christian, and a trained servant produces lasting Kingdom impact. As you journey through this school, come with a heart of humility, hunger, and expectation. God is set to enlarge your capacity, deepen your conviction, and impart grace for effective ministry.
            </p>
            <p className="font-semibold text-lamp">
              Welcome to the place where potential becomes purpose in motion.
            </p>
          </div>
          <button type="button" onClick={() => brief.current.close()} className={`${BUTTON} border border-dim`}>Close</button>
        </div>
      </dialog>
    </>
  );
};

export default InfoSection;
