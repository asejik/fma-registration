import React, { useState, useEffect, useCallback } from 'react';
import {
  collection, getDocs, query, where, doc, setDoc, deleteDoc, addDoc, onSnapshot,
} from 'firebase/firestore';
import { db } from '../services/firebase';
import { ATTENDANCE_DAYS, ATTENDANCE_STUDENTS, STUDENTS_COLLECTION, findCohort } from '../data/cohorts';
import Field, { FIELD } from './Field';
import { MAIN_BUTTON, QUIET_BUTTON } from './HallPage';
import Popup from './Popup';
import { CheckCircle2, Download, Edit2, Loader2, Minus, Trash2, UserPlus } from 'lucide-react';

const HEADING = 'font-display text-3xl leading-tight';
const formatTime = (iso) => new Date(iso).toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit', hour12: true });

function dayLabel(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'short' });
}

function exportAttendanceCSV(students, records) {
  const header = ['Name', ...ATTENDANCE_DAYS.map(dayLabel)].join(',');
  const rows = students.map((name) => {
    const cells = ATTENDANCE_DAYS.map((date) => {
      const rec = records[date]?.[name];
      return rec ? `"${new Date(rec.submittedAt).toLocaleTimeString()}"` : 'Absent';
    });
    return [`"${name}"`, ...cells].join(',');
  });
  const csv = [header, ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `FMA_Attendance_Ilorin_${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

const AttendanceAdminTab = () => {
  const [students, setStudents] = useState([]);
  const [records, setRecords] = useState({}); // { date: { name: record } }
  const [windows, setWindows] = useState({}); // { date: windowData }
  const [loading, setLoading] = useState(true);

  // Window editor state
  const [editingWindow, setEditingWindow] = useState(null); // date string
  const [windowForm, setWindowForm] = useState({ openTime: '', closeTime: '', isEnabled: true });
  const [savingWindow, setSavingWindow] = useState(false);

  // Add student state
  const [addStudentName, setAddStudentName] = useState('');
  const [addingStudent, setAddingStudent] = useState(false);
  const [showAddStudent, setShowAddStudent] = useState(false);

  // Cell edit modal
  const [cellEdit, setCellEdit] = useState(null); // { name, date }
  const [cellSaving, setCellSaving] = useState(false);

  // ── Load students ─────────────────────────────────────────────────────────
  const loadStudents = useCallback(async () => {
    const snap = await getDocs(collection(db, ATTENDANCE_STUDENTS));
    const names = snap.docs.map((d) => d.data().name).filter(Boolean);
    names.sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
    setStudents(names);
  }, []);

  // ── Load attendance records ───────────────────────────────────────────────
  const loadRecords = useCallback(async () => {
    const snap = await getDocs(
      query(collection(db, 'attendance_records'), where('cohort', '==', 'Ilorin'))
    );
    const map = {};
    snap.docs.forEach((d) => {
      const data = d.data();
      if (!map[data.date]) map[data.date] = {};
      map[data.date][data.studentName] = { ...data, id: d.id };
    });
    setRecords(map);
  }, []);

  // ── Listen to windows (real-time) ─────────────────────────────────────────
  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'attendance_windows'), (snap) => {
      const map = {};
      snap.docs.forEach((d) => { map[d.id] = d.data(); });
      setWindows(map);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    Promise.all([loadStudents(), loadRecords()]).finally(() => setLoading(false));
  }, [loadStudents, loadRecords]);

  // ── Save window ───────────────────────────────────────────────────────────
  const saveWindow = async () => {
    if (!windowForm.openTime || !windowForm.closeTime) return;
    setSavingWindow(true);
    try {
      // Convert local time strings to full ISO strings for the selected date
      const toISO = (timeStr) => {
        const [h, m] = timeStr.split(':');
        const d = new Date(`${editingWindow}T00:00:00+01:00`);
        d.setHours(parseInt(h), parseInt(m), 0, 0);
        return d.toISOString();
      };
      await setDoc(doc(db, 'attendance_windows', editingWindow), {
        date: editingWindow,
        openTime: toISO(windowForm.openTime),
        closeTime: toISO(windowForm.closeTime),
        isEnabled: windowForm.isEnabled,
      });
      setEditingWindow(null);
    } catch (err) {
      console.error('Save window error:', err);
      alert('Failed to save window. Check your connection.');
    } finally {
      setSavingWindow(false);
    }
  };

  // ── Open window editor ────────────────────────────────────────────────────
  const openWindowEditor = (date) => {
    const w = windows[date];
    if (w) {
      const toTime = (iso) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });
      setWindowForm({ openTime: toTime(w.openTime), closeTime: toTime(w.closeTime), isEnabled: w.isEnabled });
    } else {
      setWindowForm({ openTime: '08:00', closeTime: '09:00', isEnabled: true });
    }
    setEditingWindow(date);
  };

  // ── Import paid registrations ─────────────────────────────────────────────
  const importRegistered = async () => {
    setAddingStudent(true);
    try {
      const snap = await getDocs(query(
        collection(db, STUDENTS_COLLECTION), where('cohort', '==', 'Ilorin'), where('status', '==', 'paid')
      ));
      const missing = [...new Set(snap.docs.map((d) => d.data().fullName))].filter((n) => !students.includes(n));
      await Promise.all(missing.map((name) => addDoc(collection(db, ATTENDANCE_STUDENTS), { name, cohort: 'Ilorin' })));
      await loadStudents();
      alert(`${missing.length} new student(s) added from the paid Ilorin registrations.`);
    } catch (err) {
      console.error(err);
      alert('Import failed. Check your connection and try again.');
    } finally {
      setAddingStudent(false);
    }
  };

  // ── Add student ───────────────────────────────────────────────────────────
  const addStudent = async () => {
    const name = addStudentName.trim();
    if (!name || students.includes(name)) return;
    setAddingStudent(true);
    try {
      await addDoc(collection(db, ATTENDANCE_STUDENTS), { name, cohort: 'Ilorin' });
      setStudents((prev) => [...prev, name].sort());
      setAddStudentName('');
      setShowAddStudent(false);
    } catch (err) {
      console.error(err);
    } finally {
      setAddingStudent(false);
    }
  };

  // ── Delete student ────────────────────────────────────────────────────────
  const deleteStudent = async (name) => {
    if (!window.confirm(`Remove "${name}" from the student list?`)) return;
    try {
      const snap = await getDocs(
        query(collection(db, ATTENDANCE_STUDENTS), where('name', '==', name))
      );
      await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
      setStudents((prev) => prev.filter((s) => s !== name));
    } catch (err) {
      console.error(err);
    }
  };

  // ── Toggle cell (admin mark present/absent) ───────────────────────────────
  const toggleCell = async (name, date) => {
    setCellSaving(true);
    try {
      const existing = records[date]?.[name];
      if (existing) {
        // Remove (mark absent)
        await deleteDoc(doc(db, 'attendance_records', existing.id));
        setRecords((prev) => {
          const next = { ...prev };
          if (next[date]) { next[date] = { ...next[date] }; delete next[date][name]; }
          return next;
        });
      } else {
        // Mark present (admin override)
        const submittedAt = new Date(`${date}T00:00:00+01:00`).toISOString();
        const ref = await addDoc(collection(db, 'attendance_records'), {
          studentName: name, cohort: 'Ilorin', date,
          submittedAt, latitude: null, longitude: null,
          distanceFromAcademy: null, flagged: false, adminOverride: true,
        });
        setRecords((prev) => ({
          ...prev,
          [date]: { ...(prev[date] || {}), [name]: { id: ref.id, studentName: name, date, submittedAt, adminOverride: true } },
        }));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setCellSaving(false);
      setCellEdit(null);
    }
  };

  // ── Attendance count helpers ──────────────────────────────────────────────
  const dayCount = (date) => Object.keys(records[date] || {}).length;
  const studentTotal = (name) => ATTENDANCE_DAYS.filter((d) => records[d]?.[name]).length;

  if (loading) {
    return (
      <p className="flex items-center gap-3 py-16"><Loader2 size={28} className="animate-spin text-lamp" aria-hidden="true" /> Loading attendance data…</p>
    );
  }

  return (
    <>
      <section className="mt-8">
        <h2 className={HEADING}>Attendance Windows</h2>
        <p className="mt-1">Set open &amp; close times for each day</p>

        <ul className="mt-4 divide-y divide-dim/30 border-y border-dim/30">
          {ATTENDANCE_DAYS.map((date) => {
            const w = windows[date];
            return (
              <li key={date} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-3 text-base md:grid-cols-[12rem_minmax(0,1fr)_9rem_auto]">
                <div>
                  <p className="text-lg font-semibold text-white">{dayLabel(date)}</p>
                  <p className="text-dim">{date}</p>
                </div>
                <div className="max-md:row-start-2">
                  {w ? (
                    <>
                      <p className={`font-semibold ${w.isEnabled ? 'text-lamp' : 'text-dim'}`}>{w.isEnabled ? 'Enabled' : 'Disabled'}</p>
                      <p>{formatTime(w.openTime)} – {formatTime(w.closeTime)}</p>
                    </>
                  ) : (
                    <p className="text-dim">Not set</p>
                  )}
                </div>
                <p className="self-end text-right tabular-nums max-md:row-start-2 md:self-center">{dayCount(date)}/{students.length} present</p>
                <button type="button" aria-label={`${w ? 'Edit' : 'Set'} ${dayLabel(date)}`} onClick={() => openWindowEditor(date)} className={`${QUIET_BUTTON} w-28 max-md:col-start-2 max-md:row-start-1`}>
                  <Edit2 size={18} aria-hidden="true" /> {w ? 'Edit' : 'Set'}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-16">
        <h2 className={HEADING}>Attendance Register</h2>
        <p className="mt-1">Ilorin Cohort · {findCohort('Ilorin').dates} · Click any cell to toggle</p>

        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" onClick={importRegistered} disabled={addingStudent} className={QUIET_BUTTON}>
            <Download size={20} aria-hidden="true" /> Import Registered
          </button>
          <button type="button" onClick={() => setShowAddStudent(true)} className={QUIET_BUTTON}>
            <UserPlus size={20} aria-hidden="true" /> Add Student
          </button>
          <button type="button" onClick={() => exportAttendanceCSV(students, records)} className={QUIET_BUTTON}>
            <Download size={20} aria-hidden="true" /> Export CSV
          </button>
        </div>

        {/* Below 1024px every student becomes a small block with the seven days under the name. */}
        <table className="mt-6 w-full text-base max-lg:block">
          <thead className="max-lg:sr-only">
            <tr className="text-dim">
              <th className="py-3 pr-3 text-left font-semibold">#</th>
              <th className="py-3 pr-3 text-left font-semibold">Name</th>
              {ATTENDANCE_DAYS.map((date) => {
                const [weekday, ...day] = dayLabel(date).split(' ');
                return (
                  <th key={date} className="px-1 py-3 text-center font-semibold whitespace-nowrap">
                    {weekday} <span className="block font-normal">{day.join(' ')}</span>
                  </th>
                );
              })}
              <th className="px-3 py-3 text-center font-semibold">Total</th>
              <th className="py-3 text-center font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="max-lg:block">
            {students.map((name, idx) => (
              <tr key={name} className="border-t border-dim/30 max-lg:grid max-lg:grid-cols-7 max-lg:items-center max-lg:gap-y-2 max-lg:py-3">
                <td className="text-dim tabular-nums lg:pr-3">{idx + 1}</td>
                <td className="text-lg leading-snug font-semibold text-white wrap-anywhere max-lg:col-span-4 lg:pr-3">{name}</td>
                {ATTENDANCE_DAYS.map((date) => {
                  const rec = records[date]?.[name];
                  const state = rec
                    ? `Present · ${new Date(rec.submittedAt).toLocaleTimeString()}${rec.adminOverride ? ' (admin)' : ''}`
                    : 'Absent · Click to mark present';
                  return (
                    <td key={date} className="text-center max-lg:order-1 lg:px-1 lg:py-2">
                      <span aria-hidden="true" className="text-dim lg:hidden">{dayLabel(date).slice(0, 3)}</span>
                      {/* Filled: the student sent it. Outlined: the admin marked it. */}
                      <button
                        type="button"
                        onClick={() => toggleCell(name, date)}
                        disabled={cellSaving}
                        title={state}
                        aria-label={`${name}, ${dayLabel(date)}: ${state}`}
                        className={`mx-auto grid h-11 w-full max-w-11 cursor-pointer place-items-center border ${
                          !rec ? 'border-dim/40 text-dim hover:border-cream' : rec.adminOverride ? 'border-lamp text-lamp' : 'border-lamp bg-lamp text-night'
                        }`}
                      >
                        {rec ? <CheckCircle2 size={20} aria-hidden="true" /> : <Minus size={18} aria-hidden="true" />}
                      </button>
                    </td>
                  );
                })}
                <td className={`text-center font-semibold tabular-nums ${
                  studentTotal(name) === 7 ? 'text-lamp' : studentTotal(name) >= 4 ? 'text-white' : 'text-dim'
                }`}>
                  {studentTotal(name)}/7
                </td>
                <td>
                  <button
                    type="button"
                    onClick={() => deleteStudent(name)}
                    title="Remove student"
                    aria-label={`Remove student: ${name}`}
                    className="mx-auto grid h-11 w-full max-w-11 cursor-pointer place-items-center border border-dim/60 hover:border-cream hover:text-white"
                  >
                    <Trash2 size={18} aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
            {students.length === 0 && (
              <tr className="border-t border-dim/30 max-lg:block">
                <td colSpan={ATTENDANCE_DAYS.length + 4} className="py-10 text-lg max-lg:block">
                  No students yet. Click Import Registered to add the paid Ilorin registrations.
                </td>
              </tr>
            )}
          </tbody>
          <tfoot className="max-lg:block">
            <tr className="border-t border-dim max-lg:grid max-lg:grid-cols-7 max-lg:py-3">
              <td className="max-lg:hidden" />
              <td className="py-3 font-semibold max-lg:col-span-7">Total Present</td>
              {ATTENDANCE_DAYS.map((date) => (
                <td key={date} className="text-center tabular-nums">
                  <span className="font-semibold text-white">{dayCount(date)}</span><span className="text-dim max-lg:block">/{students.length}</span>
                </td>
              ))}
              <td colSpan={2} className="max-lg:hidden" />
            </tr>
          </tfoot>
        </table>
      </section>

      {editingWindow && (
        <Popup title="Set Attendance Window" busy={savingWindow} onClose={() => setEditingWindow(null)}>
          <p className="mt-1 text-dim">{dayLabel(editingWindow)}</p>
          <div className="mt-6 grid gap-5">
            <Field label="Open Time (WAT)">
              <input type="time" value={windowForm.openTime} onChange={(e) => setWindowForm((p) => ({ ...p, openTime: e.target.value }))} className={FIELD} />
            </Field>
            <Field label="Close Time (WAT)">
              <input type="time" value={windowForm.closeTime} onChange={(e) => setWindowForm((p) => ({ ...p, closeTime: e.target.value }))} className={FIELD} />
            </Field>
            <label className="flex min-h-11 cursor-pointer items-center gap-3">
              <input type="checkbox" checked={windowForm.isEnabled} onChange={(e) => setWindowForm((p) => ({ ...p, isEnabled: e.target.checked }))} className="size-6 shrink-0 accent-lamp" />
              Enable attendance for this day
            </label>
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <button type="button" disabled={savingWindow} onClick={() => setEditingWindow(null)} className={QUIET_BUTTON}>Cancel</button>
            <button type="button" disabled={savingWindow || !windowForm.openTime || !windowForm.closeTime} onClick={saveWindow} className={MAIN_BUTTON}>
              {savingWindow && <Loader2 size={20} className="animate-spin" aria-hidden="true" />} Save Window
            </button>
          </div>
        </Popup>
      )}

      {showAddStudent && (
        <Popup title="Add Student" busy={addingStudent} onClose={() => setShowAddStudent(false)}>
          <form onSubmit={(e) => { e.preventDefault(); addStudent(); }} className="mt-6">
            <Field label="Full name">
              <input type="text" value={addStudentName} onChange={(e) => setAddStudentName(e.target.value)} className={FIELD} />
            </Field>
            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              <button type="button" disabled={addingStudent} onClick={() => setShowAddStudent(false)} className={QUIET_BUTTON}>Cancel</button>
              <button type="submit" disabled={!addStudentName.trim() || addingStudent} className={MAIN_BUTTON}>
                {addingStudent && <Loader2 size={20} className="animate-spin" aria-hidden="true" />} Add
              </button>
            </div>
          </form>
        </Popup>
      )}
    </>
  );
};

export default AttendanceAdminTab;
