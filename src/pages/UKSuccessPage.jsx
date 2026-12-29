import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Copy } from 'lucide-react';
import HallPage, { PhotoHeader } from '../components/HallPage';
import Navbar from '../components/Navbar';
import { findCohort, formatMoney } from '../data/cohorts';

// UK banks accept at most 18 characters.
const REFERENCE_LENGTH = 18;

const Detail = ({ label, value, copyable }) => {
  const [message, setMessage] = useState('');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setMessage('Copied');
    } catch {
      setMessage('Copy failed');
    }
    setTimeout(() => setMessage(''), 2000);
  };

  return (
    <div className="border-t border-dim/30 py-4">
      <dt className="text-base text-dim">{label}</dt>
      <dd className="flex min-h-11 items-center gap-3 text-2xl text-white">
        {value}
        {copyable && (
          <>
            <button type="button" onClick={handleCopy} aria-label={`Copy ${label}`} className="grid size-11 cursor-pointer place-items-center text-dim hover:text-lamp">
              <Copy size={22} aria-hidden="true" />
            </button>
            <span role="status" className="text-base text-lamp">{message}</span>
          </>
        )}
      </dd>
    </div>
  );
};

const UKSuccessPage = () => {
  const { price, currency } = findCohort('UK');
  // Kept when the page is refreshed, but not when its address is opened again later.
  const fullName = useLocation().state?.fullName;

  return (
    <HallPage>
      <PhotoHeader><Navbar /></PhotoHeader>

      <main className="grid gap-10 px-side pb-20">
        <div>
          <h1 className="font-display text-[clamp(2.25rem,5vw,4.5rem)] leading-[1.06] text-balance">APPLICATION RECEIVED</h1>
          <p className="mt-4 max-w-[62ch] text-xl">
            Please complete your UK registration by making a payment of <strong className="font-semibold text-white">{price ? formatMoney(price, currency) : 'the registration fee'}</strong> to the account below.
          </p>
          <p className="mt-4 max-w-[62ch]">Please save this page or take a screenshot, so that you have these details when you pay.</p>
        </div>

        <section aria-labelledby="account" className="bg-wall px-5 pt-6 pb-2 sm:px-8">
          <h2 id="account" className="mb-4 font-display text-2xl text-lamp">CLC UK ACCOUNT</h2>
          <dl className="grid sm:grid-cols-2 sm:gap-x-10 lg:grid-cols-3">
            <Detail label="Account Name" value="Citizens of Light Church" />
            <Detail label="Bank Name" value="Metro Bank" />
            <Detail label="Account No" value="53556809" copyable />
            <Detail label="Sort Code" value="230580" copyable />
            {fullName
              ? <Detail label="Reference" value={`FMA ${fullName}`.slice(0, REFERENCE_LENGTH).trim()} copyable />
              : <Detail label="Reference" value="FMA and your name" />}
          </dl>
        </section>

        <div>
          <h2 className="font-display text-2xl text-lamp">Final Step: Confirmation</h2>
          <p className="mt-2 max-w-[62ch]">
            After transfer, email <a href="mailto:fmaunitedkingdom@gmail.com" className="font-semibold break-words text-white underline decoration-lamp underline-offset-4">fmaunitedkingdom@gmail.com</a> with the <u>Account Name</u> used for the transfer. We will reply to confirm your seat.
          </p>
          <Link to="/" className="mt-10 inline-flex min-h-13 items-center border border-dim px-6 font-semibold transition-transform active:scale-[.97]">
            Back to Home
          </Link>
        </div>
      </main>
    </HallPage>
  );
};

export default UKSuccessPage;
