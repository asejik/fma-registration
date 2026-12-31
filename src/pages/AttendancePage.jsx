import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  collection, query, where, getDocs, addDoc, onSnapshot, doc,
} from 'firebase/firestore';
import { db } from '../services/firebase';
import { ATTENDANCE_DAYS, ATTENDANCE_STUDENTS, findCohort } from '../data/cohorts';
import CbtHeader, { CbtFooter } from '../components/CbtHeader';
import ConnectionNotice from '../components/ConnectionNotice';
import { FIELD } from '../components/Field';
import HallPage, { MAIN_BUTTON } from '../components/HallPage';
import Lamp, { LampGradients } from '../components/Lamp';
import { MapPin, CheckCircle2, Loader2, ChevronDown } from 'lucide-react';

const HEADING = 'font-display text-[clamp(2.25rem,5vw,4.5rem)] leading-[1.06] text-balance';

// ── Constants ──────────────────────────────────────────────────────────────
const ACADEMY_LAT = 8.481150148398003;
const ACADEMY_LNG = 4.613082508134742;
const ALLOWED_RADIUS_M = 100;
const COHORT = 'Ilorin';

// ── Haversine distance (meters) ────────────────────────────────────────────
function haversineDistance(lat1, lng1, lat2, lng2) {
  const R = 6371000; // Earth radius in metres
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ── Today as YYYY-MM-DD (WAT = UTC+1) ─────────────────────────────────────
function getTodayWAT() {
  const now = new Date();
  // Shift to WAT (UTC+1)
  const wat = new Date(now.getTime() + 60 * 60 * 1000);
  return wat.toISOString().slice(0, 10);
}

// ── Format countdown ───────────────────────────────────────────────────────
function formatCountdown(ms) {
  if (ms <= 0) return '00:00:00';
  const totalSecs = Math.floor(ms / 1000);
  const h = Math.floor(totalSecs / 3600);
  const m = Math.floor((totalSecs % 3600) / 60);
  const s = totalSecs % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

// ── Format display date ────────────────────────────────────────────────────
function formatDateDisplay(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

const formatTime = (iso) => new Date(iso).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit', hour12: true });

// ── Component ──────────────────────────────────────────────────────────────
const AttendancePage = () => {
  const today = getTodayWAT();
  const isTrainingDay = ATTENDANCE_DAYS.includes(today);

  // Window data from Firestore (real-time)
  const [window_, setWindow_] = useState(null); // { openTime, closeTime, isEnabled }
  const [windowLoading, setWindowLoading] = useState(true);

  // Student list from Firestore
  const [students, setStudents] = useState([]);

  // Form state
  const [selectedName, setSelectedName] = useState('');
  const [nameSearch, setNameSearch] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);
  const nameButtonRef = useRef(null);

  // Submission state
  const [status, setStatus] = useState('idle'); // idle | locating | submitting | success | error | duplicate | blocked
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedTime, setSubmittedTime] = useState('');

  // Countdown state (recalculated every second)
  const [now, setNow] = useState(Date.now());

  // ── Tick every second ────────────────────────────────────────────────────
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // ── Close dropdown on outside click ─────────────────────────────────────
  useEffect(() => {
    const handler = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // ── Listen to today's attendance window (real-time) ──────────────────────
  useEffect(() => {
    const ref = doc(db, 'attendance_windows', today);
    const unsub = onSnapshot(ref, (snap) => {
      setWindow_(snap.exists() ? snap.data() : null);
      setWindowLoading(false);
    });
    return () => unsub();
  }, [today]);

  // ── Load student list from Firestore ────────────────────────────────────
  useEffect(() => {
    const fetchStudents = async () => {
      try {
        const snap = await getDocs(collection(db, ATTENDANCE_STUDENTS));
        setStudents(snap.docs.map((d) => d.data().name).filter(Boolean).sort());
      } catch (err) {
        console.error('Student list error:', err);
        setStatus('error');
        setErrorMsg('Could not load the list of names. Please check your connection and reload this page.');
      }
    };
    fetchStudents();
  }, []);

  // ── Derive window status ──────────────────────────────────────────────────
  const windowStatus = (() => {
    if (!isTrainingDay) return 'not-training-day';
    if (windowLoading) return 'loading';
    if (!window_ || !window_.isEnabled) return 'no-window';
    const open = new Date(window_.openTime).getTime();
    const close = new Date(window_.closeTime).getTime();
    if (now < open) return 'waiting';
    if (now >= open && now <= close) return 'open';
    return 'closed';
  })();

  const msToOpen = window_
    ? Math.max(0, new Date(window_.openTime).getTime() - now)
    : 0;
  const msToClose = window_
    ? Math.max(0, new Date(window_.closeTime).getTime() - now)
    : 0;

  // ── Filtered names for dropdown ───────────────────────────────────────────
  const filteredNames = nameSearch
    ? students.filter((n) => n.toLowerCase().includes(nameSearch.toLowerCase()))
    : students;

  // ── Submit handler ────────────────────────────────────────────────────────
  const handleSubmit = useCallback(async () => {
    if (!selectedName) return;

    // Re-check window is still open
    if (windowStatus !== 'open') {
      setStatus('error');
      setErrorMsg('Attendance window is no longer open. Please try again when it opens.');
      return;
    }

    setStatus('locating');
    setErrorMsg('');

    // 1. Request geolocation
    if (!navigator.geolocation) {
      setStatus('error');
      setErrorMsg('Your browser does not support geolocation. Please use a modern browser.');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        const distance = haversineDistance(latitude, longitude, ACADEMY_LAT, ACADEMY_LNG);

        // 2. Check radius
        if (distance > ALLOWED_RADIUS_M) {
          setStatus('blocked');
          setErrorMsg(
            `You are ${Math.round(distance)}m from the academy. Attendance can only be submitted within ${ALLOWED_RADIUS_M}m of the venue.`
          );
          return;
        }

        setStatus('submitting');

        // 3. Check for duplicate submission today
        try {
          const dupQ = query(
            collection(db, 'attendance_records'),
            where('date', '==', today),
            where('studentName', '==', selectedName)
          );
          const dupSnap = await getDocs(dupQ);
          if (!dupSnap.empty) {
            setStatus('duplicate');
            return;
          }

          // 4. Save record
          const submittedAt = new Date().toISOString();
          await addDoc(collection(db, 'attendance_records'), {
            studentName: selectedName,
            cohort: COHORT,
            date: today,
            submittedAt,
            latitude,
            longitude,
            accuracy: Math.round(accuracy),
            distanceFromAcademy: Math.round(distance),
            flagged: false,
          });

          setSubmittedTime(formatTime(submittedAt));
          setStatus('success');
        } catch (err) {
          console.error('Attendance submit error:', err);
          setStatus('error');
          setErrorMsg('Failed to save attendance. Please check your connection and try again.');
        }
      },
      (err) => {
        setStatus('error');
        if (err.code === 1) {
          setErrorMsg('Location access denied. Please allow location access in your browser settings and try again.');
        } else if (err.code === 2) {
          setErrorMsg('Unable to determine your location. Please ensure GPS is enabled.');
        } else {
          setErrorMsg('Location request timed out. Please try again.');
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  }, [selectedName, windowStatus, today]);

  // ── UI ────────────────────────────────────────────────────────────────────

  if (status === 'success') {
    return (
      <HallPage>
        <CbtHeader />
        <main className="flex items-center justify-between gap-6 px-side pb-16 lg:gap-20">
          <div role="status">
            <h1 className={HEADING}>Attendance Recorded!</h1>
            <p className="mt-6 text-2xl font-semibold text-white">{selectedName}</p>
            <p className="mt-1">{formatDateDisplay(today)} · {submittedTime}</p>
            <p className="mt-6 text-xl text-lamp">✅ Marked present for today</p>
          </div>
          <LampGradients />
          <div className="hidden w-44 shrink-0 sm:block lg:mr-[8vw]"><Lamp on className="h-72 lg:h-96" /></div>
        </main>
        <CbtFooter />
      </HallPage>
    );
  }

  return (
    <HallPage>
      <CbtHeader />

      <main className="grid gap-10 px-side pb-16 lg:grid-cols-2 lg:gap-20">
        <div>
          <h1 className={HEADING}>Daily Attendance</h1>
          <p className="mt-3 text-xl">Freedom Ministry Academy · Ilorin 2027</p>
          <p className="text-dim">{formatDateDisplay(today)}</p>
          {/* The lamp is on while attendance is open. */}
          <LampGradients />
          <div className="mt-8 hidden w-44 lg:block"><Lamp on={windowStatus === 'open'} className="h-80" /></div>
        </div>

        {windowLoading ? (
          <p className="flex items-center gap-3 self-start"><Loader2 size={28} className="animate-spin text-lamp" aria-hidden="true" /> Checking today's schedule…</p>
        ) : windowStatus === 'not-training-day' ? (
          <StatusPanel title="No Training Today" subtitle={`Attendance is only available on ${findCohort(COHORT).dates}.`} />
        ) : windowStatus === 'no-window' ? (
          <StatusPanel title="No Attendance Scheduled" subtitle="The admin has not opened attendance for today. Please check back later." />
        ) : windowStatus === 'waiting' ? (
          <StatusPanel title="Attendance Opens In" countdown={formatCountdown(msToOpen)} subtitle={`Opens at ${formatTime(window_.openTime)}`} />
        ) : windowStatus === 'closed' ? (
          <StatusPanel title="Attendance Closed" subtitle="Today's attendance window has passed. See you tomorrow!" />
        ) : (
          <div className="grid gap-6">
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
              <h2 className="font-display text-3xl text-lamp">Attendance Open</h2>
              <p className="text-base text-dim">
                <span className="mr-2 text-2xl font-semibold text-white tabular-nums">{formatCountdown(msToClose)}</span>
                closes at {formatTime(window_.closeTime)}
              </p>
            </div>

            <dl className="grid gap-4 border-y border-dim/30 py-4 sm:grid-cols-2">
              <div>
                <dt className="text-base text-dim">Date</dt>
                <dd className="text-white">{formatDateDisplay(today)}</dd>
              </div>
              <div>
                <dt className="text-base text-dim">Cohort</dt>
                <dd className="text-white">{COHORT}</dd>
              </div>
            </dl>

            <div
              ref={dropdownRef}
              className="relative grid gap-1.5"
              onKeyDown={(e) => {
                if (e.key !== 'Escape' || !dropdownOpen) return;
                setDropdownOpen(false);
                nameButtonRef.current.focus();
              }}
            >
              <span id="name-label">Your Name</span>
              <button
                ref={nameButtonRef}
                id="name-button"
                type="button"
                aria-labelledby="name-label name-button"
                aria-expanded={dropdownOpen}
                onClick={() => setDropdownOpen((v) => !v)}
                className={`flex cursor-pointer items-center justify-between gap-3 py-2 text-left ${FIELD}`}
              >
                <span className={selectedName ? '' : 'text-dim'}>{selectedName || 'Select your name…'}</span>
                <ChevronDown size={20} aria-hidden="true" className={`shrink-0 text-dim ${dropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {dropdownOpen && (
                <div className="absolute inset-x-0 top-full z-50 border border-dim bg-wall">
                  <div className="border-b border-dim/30 p-2">
                    <input
                      type="text"
                      value={nameSearch}
                      onChange={(e) => setNameSearch(e.target.value)}
                      placeholder="Search name…"
                      aria-label="Search name"
                      className={FIELD}
                      autoFocus
                    />
                  </div>
                  <ul className="max-h-60 divide-y divide-dim/30 overflow-y-auto overscroll-contain">
                    {filteredNames.length === 0 ? (
                      <li className="px-4 py-3 text-dim">No name found</li>
                    ) : (
                      filteredNames.map((name) => (
                        <li key={name}>
                          <button
                            type="button"
                            aria-pressed={selectedName === name}
                            onClick={() => {
                              setSelectedName(name);
                              setNameSearch('');
                              setDropdownOpen(false);
                              setStatus('idle');
                              nameButtonRef.current.focus();
                            }}
                            className={`min-h-12 w-full cursor-pointer px-4 py-2 text-left [&:focus-visible]:-outline-offset-3 ${
                              selectedName === name ? 'bg-lamp font-semibold text-night' : 'hover:bg-night hover:text-white'
                            }`}
                          >
                            {name}
                          </button>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              )}
            </div>

            <div role="alert" className="text-lamp empty:hidden">
              {status === 'blocked' && (
                <>
                  <p className="font-semibold">Outside Allowed Radius</p>
                  <p>{errorMsg}</p>
                </>
              )}
              {status === 'error' && <p>{errorMsg}</p>}
              {status === 'duplicate' && (
                <>
                  <p className="font-semibold">Already Submitted</p>
                  <p>Attendance for <span className="font-semibold">{selectedName}</span> has already been recorded today.</p>
                </>
              )}
            </div>

            <p className="flex items-start gap-2 text-base text-dim">
              <MapPin size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
              Your location will be verified. You must be within {ALLOWED_RADIUS_M}m of the academy to submit.
            </p>

            <button
              type="button"
              disabled={!selectedName || status === 'locating' || status === 'submitting'}
              onClick={handleSubmit}
              className={MAIN_BUTTON}
            >
              {status === 'locating' || status === 'submitting'
                ? <Loader2 size={20} className="animate-spin" aria-hidden="true" />
                : <CheckCircle2 size={20} aria-hidden="true" />}
              {status === 'locating' ? 'Getting your location…' : status === 'submitting' ? 'Submitting…' : 'Mark Attendance'}
            </button>
          </div>
        )}
      </main>

      <CbtFooter />

      <ConnectionNotice saving={status === 'submitting'}>
        Keep this page open. Your attendance will be saved when the connection returns.
      </ConnectionNotice>
    </HallPage>
  );
};

const StatusPanel = ({ title, subtitle, countdown }) => (
  <div>
    <h2 className="font-display text-3xl text-lamp">{title}</h2>
    {countdown && <p className="mt-3 font-display text-6xl text-white tabular-nums">{countdown}</p>}
    <p className="mt-3 max-w-[62ch] text-xl">{subtitle}</p>
  </div>
);

export default AttendancePage;
