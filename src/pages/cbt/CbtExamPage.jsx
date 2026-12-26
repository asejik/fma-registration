import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../../services/firebase';
import { getRandomQuestions } from '../../data/cbtQuestions';
import { CBT_PROGRESS, CBT_RESULTS, CBT_USERS, examStatus, findCohort } from '../../data/cohorts';
import ConnectionNotice from '../../components/ConnectionNotice';
import HallPage, { MAIN_BUTTON, QUIET_BUTTON } from '../../components/HallPage';
import { ChevronLeft, ChevronRight, Clock, Loader2 } from 'lucide-react';
import logo from '../../assets/images/fma-logo.webp';

const TOTAL_TIME_SECONDS = 25 * 60; // 25 minutes
const TOTAL_QUESTIONS = 60;
const OPTIONS = ['A', 'B', 'C', 'D'];

// ─── Utility: calculate score ──────────────────────────────────────────────
function calculateScore(questions, answers) {
  let correct = 0;
  questions.forEach((q) => {
    if (answers[q.id] === q.answer) correct++;
  });
  return { correct, total: questions.length, score: correct };
}

// ─── Utility: format seconds ───────────────────────────────────────────────
function formatTime(secs) {
  const m = Math.floor(secs / 60)
    .toString()
    .padStart(2, '0');
  const s = (secs % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

// A page with one message in the middle: loading, submitting, or a problem.
const MessagePage = ({ title, text, isBusy, children }) => (
  <HallPage>
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 px-side py-10 text-center">
      {isBusy && <Loader2 size={48} className="animate-spin text-lamp" aria-hidden="true" />}
      <div role="status">
        {title && <h1 className="font-display text-3xl">{title}</h1>}
        <p className="mt-2 max-w-[62ch]">{text}</p>
      </div>
      {children}
    </main>
  </HallPage>
);

// ─── Component ─────────────────────────────────────────────────────────────
const CbtExamPage = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({}); // { questionId: 'A'|'B'|'C'|'D' }
  const [currentIdx, setCurrentIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TOTAL_TIME_SECONDS);
  const [examState, setExamState] = useState('loading'); // loading | active | submitting | submitted | failed | closed | error
  const [isSavingProgress, setIsSavingProgress] = useState(false);
  const confirmRef = useRef(null);
  const startTimeRef = useRef(null);
  const timerRef = useRef(null);
  // Absolute deadline timestamp (ms). Derived from wall-clock so the timer
  // is immune to browser tab throttling / setInterval drift.
  const deadlineRef = useRef(null);

  // ── Auth guard + load ────────────────────────────────────────────────────
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        navigate('/cbt/login');
        return;
      }
      setUser(u);

      try {
        console.log('CBT: Auth state changed, user:', u.uid);
        const profileDoc = await getDoc(doc(db, CBT_USERS, u.uid));
        if (!profileDoc.exists()) {
          // The welcome page rebuilds a missing profile from the registration.
          navigate('/cbt/welcome');
          return;
        }
        const data = profileDoc.data();

        setProfile(data);

        if (data.hasTakenExam) {
          navigate('/cbt/results-submitted');
          return;
        }

        // Generate questions pool
        const qs = getRandomQuestions(TOTAL_QUESTIONS, data.cohort);
        setQuestions(qs);

        // Restore saved progress. A new attempt can only start while the exam is open.
        try {
          const progressDoc = await getDoc(doc(db, CBT_PROGRESS, u.uid));
          if (progressDoc.exists()) {
            const saved = progressDoc.data();
            if (saved.completed) {
              navigate('/cbt/results-submitted');
              return;
            }
            if (saved.answers) setAnswers(saved.answers);
            if (saved.questions && saved.questions.length === TOTAL_QUESTIONS) {
              setQuestions(saved.questions);
            }

            // An attempt whose time has run out is submitted on the first timer tick.
            deadlineRef.current = saved.deadline;
          } else if (examStatus(findCohort(data.cohort)) === 'open') {
            deadlineRef.current = Date.now() + TOTAL_TIME_SECONDS * 1000;
            await setDoc(doc(db, CBT_PROGRESS, u.uid), {
              questions: qs,
              answers: {},
              deadline: deadlineRef.current,
              startedAt: new Date().toISOString(),
            });
          } else {
            setExamState('closed');
            return;
          }
          setTimeLeft(Math.max(0, Math.round((deadlineRef.current - Date.now()) / 1000)));
        } catch (progressErr) {
          console.warn('Progress check error:', progressErr);
          setExamState('error');
          return;
        }

        startTimeRef.current = Date.now();
        setExamState('active');
      } catch (err) {
        console.error('Exam load error', err);
        setExamState('error');
      }
    });
    return () => unsub();
  }, [navigate]);

  // ── Answer selection ──────────────────────────────────────────────────────
  const handleAnswer = useCallback(
    (qId, option) => {
      setAnswers((prev) => ({ ...prev, [qId]: option }));
    },
    []
  );

  // ── Submit ────────────────────────────────────────────────────────────────
  const submitExam = useCallback(
    async (autoSubmit = false) => {
      clearInterval(timerRef.current);
      setExamState('submitting');

      const answersSnapshot = answers; // capture current answers
      const { score, correct } = calculateScore(questions, answersSnapshot);
      const durationMs = startTimeRef.current ? Date.now() - startTimeRef.current : 0;
      const durationSecs = Math.round(durationMs / 1000);
      const minutesTaken = Math.floor(durationSecs / 60);
      const secondsTaken = durationSecs % 60;
      const durationStr = `${minutesTaken}m ${secondsTaken}s`;

      try {
        const u = auth.currentUser;
        const profileData = profile || {};

        // Save result
        const resultData = {
          uid: u?.uid,
          fullName: profileData.fullName || u?.displayName || '',
          email: profileData.email || u?.email || '',
          cohort: profileData.cohort || '',
          score,
          correct,
          totalQuestions: questions.length,
          duration: durationStr,
          durationSeconds: durationSecs,
          submittedAt: new Date().toISOString(),
          // Audit metadata
          integrity: {
            clientStartTime: startTimeRef.current,
            clientFinishTime: Date.now(),
            version: '2.0-secured'
          },
          autoSubmitted: autoSubmit,
          answers: answersSnapshot,
        };

        // Primary action: Write the result
        await setDoc(doc(db, CBT_RESULTS, u.uid), resultData);

        // Mark user as having taken exam (use merge: true so it never throws if doc is missing)
        try {
          await setDoc(
            doc(db, CBT_USERS, u.uid),
            {
              hasTakenExam: true,
              lastScore: score,
            },
            { merge: true }
          );
        } catch (uErr) {
          console.warn('User status update warning:', uErr);
        }

        // Clean up progress (soft fail if missing/failed)
        try {
          await setDoc(
            doc(db, CBT_PROGRESS, u.uid),
            { completed: true },
            { merge: true }
          );
        } catch (pErr) {
          console.warn('Progress cleanup warning:', pErr);
        }

        // Backup to Google Sheets Webhook (asynchronous)
        const webhookUrl = import.meta.env.VITE_GOOGLE_SHEETS_WEBHOOK_URL;
        if (webhookUrl) {
          fetch(webhookUrl, {
            method: 'POST',
            body: JSON.stringify({
              name: resultData.fullName,
              email: resultData.email,
              cohort: resultData.cohort,
              score: resultData.score,
              correct: resultData.correct,
              total: resultData.totalQuestions,
              duration: resultData.duration,
              submittedAt: resultData.submittedAt,
              autoSubmitted: resultData.autoSubmitted,
            }),
          }).catch((err) => console.error('Webhook backup failed:', err));
        }

        // Transition to submitted state
        setExamState('submitted');

        // Redirect to confirmation page
        setTimeout(() => {
          navigate('/cbt/results-submitted', {
            state: {
              score,
              correct,
              total: questions.length,
              duration: durationStr,
              name: profileData.fullName,
            },
          });
        }, 1500);
      } catch (err) {
        console.error('Submit error:', err);
        setExamState('failed');
      }
    },
    [answers, questions, profile, navigate]
  );

  // ── Timer ─────────────────────────────────────────────────────────────────
  // Use a ref for submitExam to ensure the timer interval always calls the latest version
  // (avoiding stale closure with empty answers)
  const submitExamRef = useRef(submitExam);
  useEffect(() => {
    submitExamRef.current = submitExam;
  }, [submitExam]);

  useEffect(() => {
    if (examState !== 'active') return;

    timerRef.current = setInterval(() => {
      if (!deadlineRef.current) return;
      // Compute remaining time from the absolute wall-clock deadline so the
      // timer is accurate even when the browser throttles this interval
      // (e.g. the tab is backgrounded or the user switches away).
      const remaining = Math.round((deadlineRef.current - Date.now()) / 1000);
      if (remaining <= 0) {
        clearInterval(timerRef.current);
        setTimeLeft(0);
        submitExamRef.current(true);
      } else {
        setTimeLeft(remaining);
      }
    }, 1000);

    return () => clearInterval(timerRef.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examState]);

  // ── Save progress periodically ────────────────────────────────────────────
  // We use refs for timeLeft and answers to ensure the 15-second interval 
  // is stable and never reset by the 1-second clock ticks.
  const answersRef = useRef(answers);

  useEffect(() => { answersRef.current = answers; }, [answers]);

  useEffect(() => {
    if (examState !== 'active' || !user) return;

    const saveProgress = async () => {
      setIsSavingProgress(true);
      try {
        // Persist the absolute deadline so a page refresh restores the
        // correct remaining time rather than replaying a stale timeLeft value.
        await updateDoc(doc(db, CBT_PROGRESS, user.uid), {
          answers: answersRef.current,
          deadline: deadlineRef.current,
        });
      } catch (e) {
        // silent fail
      } finally {
        setIsSavingProgress(false);
      }
    };

    const interval = setInterval(saveProgress, 15000);
    return () => clearInterval(interval);
  }, [examState, user]);

  // ── Screens without a question ────────────────────────────────────────────
  if (examState === 'loading') return <MessagePage isBusy text="Loading your exam…" />;

  if (examState === 'closed') {
    return (
      <MessagePage title="Exam Not Open" text="The exam for your cohort can only be started on its exam day. Return to the portal to see the date.">
        <button type="button" onClick={() => navigate('/cbt/welcome')} className={QUIET_BUTTON}>Return to Portal</button>
      </MessagePage>
    );
  }

  if (examState === 'error') {
    return (
      <MessagePage title="Connection Issue" text="Unable to load exam questions due to a network hiccup. Please check your connection and retry.">
        <button type="button" onClick={() => window.location.reload()} className={MAIN_BUTTON}>Retry Loading Exam</button>
      </MessagePage>
    );
  }

  if (examState === 'failed') {
    return (
      <MessagePage text="Network connection error while submitting. Please check your connection and tap Submit again.">
        <button type="button" onClick={() => submitExam(Date.now() >= deadlineRef.current)} className={MAIN_BUTTON}>Submit</button>
      </MessagePage>
    );
  }

  if (examState === 'submitting' || examState === 'submitted') {
    const isSubmitted = examState === 'submitted';
    return (
      <MessagePage
        isBusy
        title={isSubmitted ? 'Exam Submitted!' : 'Submitting…'}
        text={isSubmitted ? 'Redirecting to your results…' : 'Please wait, saving your answers…'}
      >
        <ConnectionNotice saving={!isSubmitted}>
          Keep this page open. Your exam will be submitted when the connection returns.
        </ConnectionNotice>
      </MessagePage>
    );
  }

  const currentQ = questions[currentIdx];

  if (!currentQ) {
    return (
      <MessagePage isBusy text="Preparing questions…">
        <button type="button" onClick={() => window.location.reload()} className={QUIET_BUTTON}>Tap here if it takes too long</button>
      </MessagePage>
    );
  }

  // ── Exam ──────────────────────────────────────────────────────────────────
  const isWarning = timeLeft <= 300; // 5 minutes
  const answeredCount = Object.keys(answers).length;
  const isLast = currentIdx === questions.length - 1;

  const goTo = (index) => {
    setCurrentIdx(index);
    window.scrollTo(0, 0);
  };
  const askToSubmit = () => confirmRef.current.showModal();

  return (
    <HallPage>
      <header className="sticky top-0 z-20 bg-night">
        <div className="flex items-center justify-between gap-3 px-side py-2">
          <div className="flex items-center gap-3 leading-tight sm:min-w-48">
            <img src={logo} alt="FMA" width="46" height="48" className="h-12 w-auto" />
            <div className="hidden sm:block">
              <p className="font-semibold">FMA CBT</p>
              <p className="text-base text-dim">{profile?.cohort} Cohort</p>
            </div>
          </div>

          <p className={`flex min-h-11 items-center gap-2 px-2 text-2xl font-semibold tabular-nums ${isWarning ? 'bg-lamp text-night' : 'text-white'}`}>
            {!isWarning && <Clock size={20} aria-hidden="true" />}
            {formatTime(timeLeft)}
            <span role="status" className="text-base empty:hidden">{isWarning && '⚠ LOW'}</span>
          </p>

          <div className="flex items-center justify-end gap-4 sm:min-w-48">
            <span className="hidden text-base text-dim sm:block lg:hidden">{answeredCount}/{questions.length} answered</span>
            <button type="button" onClick={askToSubmit} className="min-h-11 cursor-pointer border border-dim px-4 font-semibold transition-transform active:scale-[.97]">
              Submit
            </button>
          </div>
        </div>
        <div className="h-1 bg-wall">
          <div className="h-full bg-lamp" style={{ width: `${((currentIdx + 1) / questions.length) * 100}%` }} />
        </div>
      </header>

      <main className="grid gap-12 px-side py-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-20 lg:py-12">
        <div className="max-w-3xl">
          <div aria-live="polite" className="flex flex-wrap gap-x-4">
            <h1 className="font-semibold text-lamp">Question {currentIdx + 1} of {questions.length}</h1>
            <p className="text-dim">{currentQ.course}</p>
          </div>

          <fieldset key={currentQ.id} className="mt-3">
            <legend className="text-xl leading-snug font-semibold text-white lg:text-2xl">{currentQ.question}</legend>
            <div className="mt-6 grid gap-3">
              {OPTIONS.map((opt, i) => {
                if (!currentQ.options[i]) return null;
                const isSelected = answers[currentQ.id] === opt;

                return (
                  <label
                    key={opt}
                    className={`relative flex min-h-15 cursor-pointer items-stretch border bg-wall transition-colors has-focus-visible:outline-3 has-focus-visible:outline-offset-4 has-focus-visible:outline-lamp
                      ${isSelected ? 'border-lamp text-white' : 'border-dim/60 hover:border-cream'}`}
                  >
                    <input type="radio" name={currentQ.id} checked={isSelected} onChange={() => handleAnswer(currentQ.id, opt)} className="sr-only" />
                    <span className={`grid w-13 shrink-0 place-items-center font-semibold transition-colors ${isSelected ? 'bg-lamp text-night' : 'text-dim'}`}>{opt}</span>
                    <span className="self-center px-3 py-3 leading-snug">{currentQ.options[i]}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-8 flex justify-between gap-4">
            <button type="button" onClick={() => goTo(currentIdx - 1)} disabled={currentIdx === 0} className={`${QUIET_BUTTON} pl-4`}>
              <ChevronLeft size={20} aria-hidden="true" /> Previous
            </button>
            {isLast ? (
              <button type="button" onClick={askToSubmit} className={MAIN_BUTTON}>Submit Exam</button>
            ) : (
              <button type="button" onClick={() => goTo(currentIdx + 1)} className={`${MAIN_BUTTON} pr-4`}>
                Next <ChevronRight size={20} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="lg:sticky lg:top-28 lg:self-start">
          <p>{answeredCount} / {questions.length} answered</p>
          <div className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5">
            {questions.map((q, i) => (
              <button
                key={q.id}
                type="button"
                onClick={() => goTo(i)}
                title={`Question ${i + 1}`}
                aria-label={`Question ${i + 1}${answers[q.id] ? ', answered' : ''}`}
                aria-current={i === currentIdx || undefined}
                className={`h-11 cursor-pointer border-b-4 text-base font-semibold tabular-nums transition-colors ${
                  i === currentIdx ? 'border-lamp bg-lamp text-night' : answers[q.id] ? 'border-lamp bg-wall text-white' : 'border-transparent bg-wall text-dim hover:text-white'
                }`}
              >
                {i + 1}
              </button>
            ))}
          </div>
        </div>
      </main>

      <ConnectionNotice saving={isSavingProgress}>
        Keep this page open and continue. Your answers will be saved when the connection returns.
      </ConnectionNotice>

      <dialog ref={confirmRef} aria-labelledby="confirm-title" className="m-auto w-[calc(100%-2rem)] max-w-lg bg-wall p-6 text-cream backdrop:bg-black/80 sm:p-8">
        <h2 id="confirm-title" className="font-display text-3xl">Submit Exam?</h2>
        <p className="mt-3">
          You have answered <strong className="font-semibold text-white">{answeredCount}</strong> out of{' '}
          <strong className="font-semibold text-white">{questions.length}</strong> questions.
        </p>
        {answeredCount < questions.length && (
          <p className="mt-3 text-lamp">⚠ {questions.length - answeredCount} question(s) are unanswered and will be marked incorrect.</p>
        )}
        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          <button type="button" onClick={() => confirmRef.current.close()} className={QUIET_BUTTON}>Continue Exam</button>
          <button type="button" onClick={() => submitExam(false)} className={MAIN_BUTTON}>Yes, Submit</button>
        </div>
      </dialog>
    </HallPage>
  );
};

export default CbtExamPage;
