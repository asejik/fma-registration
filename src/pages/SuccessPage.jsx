import React, { useEffect, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import ConnectionNotice from '../components/ConnectionNotice';
import HallPage, { PhotoHeader, QUIET_BUTTON } from '../components/HallPage';
import Lamp, { LampGradients } from '../components/Lamp';
import Navbar from '../components/Navbar';

const HEADING = 'font-display text-[clamp(2.5rem,6vw,6rem)] leading-[1.06] text-balance';
const CHECKS_BEFORE_LATE = 20;

const CallWithReference = ({ reference }) => (
  <>
    call <a href="tel:+2347032566946" className="font-semibold whitespace-nowrap text-white underline decoration-lamp underline-offset-4">0703 256 6946</a> and give this reference: <strong className="font-semibold break-all text-white">{reference}</strong>
  </>
);

const SuccessPage = () => {
  const reference = useSearchParams()[0].get('reference');
  const [status, setStatus] = useState(null); // null until the webhook has saved the payment, then 'paid' or 'review'
  const [isLate, setIsLate] = useState(false);

  useEffect(() => {
    if (!reference) return;
    let timer;
    let isStopped = false;
    let checks = 0;

    const check = async () => {
      let saved = null;
      try {
        const response = await fetch(`/api/registration-status?reference=${encodeURIComponent(reference)}`);
        if (response.ok) saved = (await response.json()).status;
      } catch {
        // No connection. The next check tries again.
      }
      if (isStopped) return;
      if (saved) {
        setStatus(saved);
        return;
      }
      checks += 1;
      if (checks >= CHECKS_BEFORE_LATE) setIsLate(true);
      timer = setTimeout(check, checks < CHECKS_BEFORE_LATE ? 3000 : 15000);
    };

    check();
    return () => {
      isStopped = true;
      clearTimeout(timer);
    };
  }, [reference]);

  if (!reference) return <Navigate to="/" replace />;

  return (
    <HallPage>
      <PhotoHeader><Navbar /></PhotoHeader>

      <main className="flex items-center justify-between gap-6 px-side pb-16 lg:gap-20">
        <div aria-live="polite">
          {status === 'paid' ? (
            <>
              <h1 className={HEADING}>YOU ARE IN!</h1>
              <p className="mt-4 max-w-[62ch] text-xl">Payment successful. Your seat at Freedom Ministry Academy has been secured.</p>

              <h2 className="mt-10 font-display text-2xl text-lamp">Next Steps:</h2>
              <p className="mt-2 max-w-[62ch]">
                We have sent a confirmation email to your inbox. It contains your receipt and further instructions.
              </p>
            </>
          ) : status ? (
            <>
              <h1 className={HEADING}>Payment received</h1>
              <p className="mt-4 max-w-[62ch] text-xl">
                We need to check your payment before we can confirm your seat. Please <CallWithReference reference={reference} />
              </p>
            </>
          ) : (
            <>
              <h1 className={HEADING}>Confirming your payment</h1>
              <p className="mt-4 max-w-[62ch] text-xl">
                {isLate ? (
                  <>This is taking longer than usual. Please do not pay again. If this page does not change, <CallWithReference reference={reference} /></>
                ) : 'This usually takes a few seconds.'}
              </p>
            </>
          )}

          {status && <Link to="/" className={`mt-10 ${QUIET_BUTTON}`}>Back to Home</Link>}
        </div>

        <LampGradients />
        <div className="hidden w-44 shrink-0 sm:block lg:mr-[8vw]"><Lamp on={status === 'paid'} className="h-72 lg:h-96" /></div>
      </main>

      <footer className="px-side pb-10 text-base text-dim">
        <p>&copy; {new Date().getFullYear()} Freedom Ministry Academy.</p>
      </footer>

      {!status && <ConnectionNotice>This page will continue when the connection returns.</ConnectionNotice>}
    </HallPage>
  );
};

export default SuccessPage;
