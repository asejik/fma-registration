import React from 'react';
import { useLocation, Link } from 'react-router-dom';
import CbtHeader, { CbtFooter } from '../../components/CbtHeader';
import HallPage, { QUIET_BUTTON } from '../../components/HallPage';
import Lamp, { LampGradients } from '../../components/Lamp';

const CbtResultsSubmittedPage = () => {
  const { state } = useLocation();
  const { name } = state || {};

  return (
    <HallPage>
      <CbtHeader />

      <main className="flex items-center justify-between gap-6 px-side pb-16 lg:gap-20">
        <div>
          <h1 className="font-display text-[clamp(2.5rem,6vw,6rem)] leading-[1.06] text-balance">Exam Completed!</h1>
          <p className="mt-4 max-w-[62ch] text-xl">
            Well done, {name?.split(' ')[0] || 'Candidate'}. Your examination has been successfully submitted and recorded.
          </p>
          <p className="mt-6 max-w-[62ch]">
            Your results have been securely sent to the Academy administration for review.
            You will be contacted via your registered email with further instructions.
          </p>
          <Link to="/" className={`mt-10 ${QUIET_BUTTON}`}>Return to Home</Link>
        </div>

        <LampGradients />
        <div className="hidden w-44 shrink-0 sm:block lg:mr-[8vw]"><Lamp on className="h-72 lg:h-96" /></div>
      </main>

      <CbtFooter />
    </HallPage>
  );
};

export default CbtResultsSubmittedPage;
