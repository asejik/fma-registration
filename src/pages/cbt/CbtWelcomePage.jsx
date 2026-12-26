import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc, setDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { auth, db } from '../../services/firebase';
import { CBT_USERS, STUDENTS_COLLECTION, examStatus, findCohort } from '../../data/cohorts';
import { Loader2, LogOut } from 'lucide-react';
import CbtHeader, { CbtFooter } from '../../components/CbtHeader';
import HallPage, { MAIN_BUTTON } from '../../components/HallPage';
import Lamp, { LampGradients } from '../../components/Lamp';

const RULES = [
  '25 minutes total time. The exam will auto-submit when time is up.',
  'Each question carries equal marks. Total score is 60.',
  'You may navigate back and forth between questions at any time.',
  'Do not refresh or close the browser during the exam.',
  'Unanswered questions at the end will count as incorrect.',
];

const STATS = [['Questions', '60'], ['Duration', '25 mins'], ['Total Score', '60 Marks']];

const NOTICES = {
  upcoming: { title: 'Exam Not Open Yet' },
  closed: { title: 'Examination Window Closed', text: 'The exam for this cohort has ended. New attempts are no longer accepted.' },
  unregistered: { title: 'No 2027 Registration Found', text: 'There is no paid 2027 registration for this email address.' },
  failed: { title: 'Could Not Load Your Details', text: 'Please check your connection and reload this page.' },
};

const CbtWelcomePage = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        navigate('/cbt/login');
        return;
      }
      setUser(u);

      try {
        let profileDoc = await getDoc(doc(db, CBT_USERS, u.uid));
        let data = profileDoc.exists() ? profileDoc.data() : null;

        // Auto-recovery: If cbt_users profile is missing, try to rebuild from the 2027 registrations
        if (!data) {
          console.warn('CBT: Profile missing for UID:', u.uid, '. Attempting auto-recovery...');
          const email = (u.email || '').toLowerCase().trim();
          if (email) {
            const q = query(
              collection(db, STUDENTS_COLLECTION),
              where('email', '==', email),
              where('status', '==', 'paid')
            );
            const snap = await getDocs(q);
            if (!snap.empty) {
              const sData = snap.docs[0].data();
              data = {
                uid: u.uid,
                fullName: sData.fullName || u.displayName || 'Participant',
                email: email,
                cohort: sData.cohort,
                activated: true,
                createdAt: new Date().toISOString(),
                hasTakenExam: false,
              };
              await setDoc(doc(db, CBT_USERS, u.uid), data, { merge: true });
            }
          }
        }

        if (data) {
          setProfile(data);
          if (data.hasTakenExam) {
            navigate('/cbt/results-submitted');
            return;
          }
        }
      } catch (err) {
        console.error('Failed to load profile', err);
        setLoadFailed(true);
      } finally {
        setLoading(false);
      }
    });
    return () => unsub();
  }, [navigate]);

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/cbt/login');
  };

  if (loading) {
    return (
      <HallPage>
        <div className="grid min-h-svh place-items-center"><Loader2 size={48} className="animate-spin text-lamp" /></div>
      </HallPage>
    );
  }

  const cohort = findCohort(profile?.cohort);
  const status = loadFailed ? 'failed' : cohort ? examStatus(cohort) : 'unregistered';

  const firstName = (profile?.fullName || user?.displayName || 'Participant').split(' ')[0];
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  return (
    <HallPage>
      <CbtHeader title="Freedom Ministry Academy" subtitle="CBT Examination Portal">
        <button type="button" onClick={handleLogout} className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 font-semibold hover:text-lamp">
          <LogOut size={20} aria-hidden="true" /> Sign Out
        </button>
      </CbtHeader>

      <main className="grid gap-12 px-side pb-16 lg:grid-cols-2 lg:gap-20">
        <div>
          <p className="text-xl">{greeting},</p>
          <h1 className="font-display text-[clamp(2.25rem,5vw,4.5rem)] leading-[1.06] text-balance wrap-anywhere">{firstName} 👋</h1>
          {profile && (
            <>
              <p className="mt-4 wrap-anywhere">{profile.email}</p>
              <p>{profile.cohort} Cohort</p>
            </>
          )}
          {/* The lamp is on while the exam can be started. */}
          <LampGradients />
          <div className="mt-8 hidden w-44 lg:block"><Lamp on={status === 'open'} className="h-80" /></div>
        </div>

        <div>
          <h2 className="font-display text-3xl">Exam Instructions</h2>
          <ul className="mt-4 max-w-[62ch] divide-y divide-dim/30">
            {RULES.map((rule) => <li key={rule} className="py-3">{rule}</li>)}
          </ul>

          <dl className="mt-6 grid grid-cols-3 gap-4">
            {STATS.map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse justify-end">
                <dt className="text-base text-dim">{label}</dt>
                <dd className="text-2xl font-semibold text-white">{value}</dd>
              </div>
            ))}
          </dl>

          {status === 'open' ? (
            <button type="button" onClick={() => navigate('/cbt/exam')} className={`mt-10 w-full ${MAIN_BUTTON}`}>
              Click to Start Exam
            </button>
          ) : (
            <div className="mt-10">
              <h3 className="font-display text-3xl text-lamp">{NOTICES[status].title}</h3>
              <p className="mt-3 max-w-[62ch]">
                {status === 'upcoming'
                  ? `The ${cohort.name} exam opens on ${new Date(cohort.examDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}, for that day only.`
                  : NOTICES[status].text}
              </p>
              <p className="mt-3 text-dim">If you need help, please contact the academy administration.</p>
            </div>
          )}
        </div>
      </main>

      <CbtFooter />
    </HallPage>
  );
};

export default CbtWelcomePage;
