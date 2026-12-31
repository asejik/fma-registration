import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { ADMIN_EMAIL, auth, db } from '../../services/firebase';
import { collection, getDocs, query, orderBy, doc, deleteDoc, updateDoc } from 'firebase/firestore';
import AttendanceAdminTab from '../../components/AttendanceAdminTab';
import { CBT_PROGRESS, CBT_RESULTS, CBT_USERS, COHORTS } from '../../data/cohorts';
import { AdminHeader } from '../../components/CbtHeader';
import Field, { FIELD } from '../../components/Field';
import HallPage, { MAIN_BUTTON, QUIET_BUTTON } from '../../components/HallPage';
import Popup from '../../components/Popup';
import { ChevronDown, ChevronUp, Clock, Download, FileSpreadsheet, FileText, Loader2, LogOut, Trash2 } from 'lucide-react';

// ─── CSV Export ────────────────────────────────────────────────────────────
function exportCSV(data) {
  const headers = ['#', 'Full Name', 'Email', 'Cohort', 'Score (/60)', 'Duration', 'Date', 'Time', 'Auto Submitted'];
  const rows = data.map((r, i) => {
    const dt = r.submittedAt ? new Date(r.submittedAt) : null;
    return [
      i + 1,
      `"${r.fullName || ''}"`,
      `"${r.email || ''}"`,
      r.cohort || '',
      r.score ?? '',
      `"${r.duration || ''}"`,
      dt ? dt.toLocaleDateString() : '',
      dt ? dt.toLocaleTimeString() : '',
      r.autoSubmitted ? 'Yes' : 'No',
    ].join(',');
  });
  const csv = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `FMA_CBT_Results_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── Excel-like TSV Export (opens in Excel) ────────────────────────────────
function exportExcel(data) {
  const headers = ['#', 'Full Name', 'Email', 'Cohort', 'Score (/60)', 'Duration', 'Date', 'Time', 'Auto Submitted'];
  const rows = data.map((r, i) => {
    const dt = r.submittedAt ? new Date(r.submittedAt) : null;
    return [
      i + 1,
      r.fullName || '',
      r.email || '',
      r.cohort || '',
      r.score ?? '',
      r.duration || '',
      dt ? dt.toLocaleDateString() : '',
      dt ? dt.toLocaleTimeString() : '',
      r.autoSubmitted ? 'Yes' : 'No',
    ].join('\t');
  });
  const tsv = [headers.join('\t'), ...rows].join('\n');
  const blob = new Blob([tsv], { type: 'application/vnd.ms-excel;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `FMA_CBT_Results_${new Date().toISOString().slice(0, 10)}.xls`;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── PDF Print ────────────────────────────────────────────────────────────
function exportPDF(data) {
  const rows = data.map((r, i) => {
    const dt = r.submittedAt ? new Date(r.submittedAt) : null;
    return `
      <tr>
        <td>${i + 1}</td>
        <td>${r.fullName || '-'}</td>
        <td>${r.email || '-'}</td>
        <td>${r.cohort || '-'}</td>
        <td style="font-weight:bold">${r.score ?? '-'} / 60</td>
        <td>${r.duration || '-'}</td>
        <td>${dt ? dt.toLocaleDateString() : '-'} ${dt ? dt.toLocaleTimeString() : ''}</td>
        <td>${r.autoSubmitted ? 'Auto' : 'Manual'}</td>
      </tr>`;
  }).join('');

  const html = `
    <!DOCTYPE html><html><head>
    <title>FMA CBT Results</title>
    <style>
      body { font-family: Arial, sans-serif; font-size: 11px; padding: 20px; }
      h1 { font-size: 18px; margin-bottom: 4px; }
      p { color: #666; margin-bottom: 16px; }
      table { width: 100%; border-collapse: collapse; }
      th { background: #1e1b4b; color: white; padding: 8px 6px; text-align: left; font-size: 10px; text-transform: uppercase; }
      td { padding: 7px 6px; border-bottom: 1px solid #eee; }
      tr:nth-child(even) td { background: #f8f8ff; }
    </style>
    </head><body>
    <h1>FMA CBT Examination Results</h1>
    <p>Generated: ${new Date().toLocaleString()} &mdash; Total Participants: ${data.length}</p>
    <table>
      <thead><tr>
        <th>#</th><th>Name</th><th>Email</th><th>Cohort</th>
        <th>Score (/60)</th><th>Duration</th><th>Date & Time</th><th>Submit Type</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table>
    </body></html>`;

  const printWin = window.open('', '_blank');
  printWin.document.write(html);
  printWin.document.close();
  printWin.focus();
  setTimeout(() => printWin.print(), 400);
}

// ─── Component ─────────────────────────────────────────────────────────────
const TABS = [
  { id: 'cbt', label: 'CBT Results' },
  { id: 'attendance', label: 'Attendance' },
];

const COLUMNS = [
  { label: '#', field: null },
  { label: 'Name', field: 'fullName' },
  { label: 'Email', field: 'email' },
  { label: 'Cohort', field: 'cohort' },
  { label: 'Score (/60)', field: 'score' },
  { label: 'Duration', field: 'durationSeconds' },
  { label: 'Date & Time', field: 'submittedAt' },
  { label: 'Submit', field: null },
  { label: 'Actions', field: null },
];

const EXPORTS = [
  { label: 'Export as CSV', icon: FileText, action: exportCSV },
  { label: 'Export as Excel', icon: FileSpreadsheet, action: exportExcel },
  { label: 'Print / PDF', icon: Download, action: exportPDF },
];

const CbtAdminDashboard = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('cbt');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  const [search, setSearch] = useState('');
  const [cohortFilter, setCohortFilter] = useState('All');
  const [sortField, setSortField] = useState('submittedAt');
  const [sortDir, setSortDir] = useState('desc');
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [deleteModal, setDeleteModal] = useState({ show: false, result: null, loading: false });

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user && user.email === ADMIN_EMAIL) {
        setIsAdmin(true);
        setAuthLoading(false);
      } else {
        navigate('/cbt/admin-login');
      }
    });
    return () => unsub();
  }, [navigate]);

  useEffect(() => {
    if (!isAdmin) return;
    
    const fetchResults = async () => {
      try {
        const q = query(collection(db, CBT_RESULTS), orderBy('submittedAt', 'desc'));
        const snap = await getDocs(q);
        setResults(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchResults();
  }, [isAdmin]);

  const handleLogout = async () => {
    await signOut(auth);
    navigate('/cbt/admin-login');
  };

  // ── Filter + Sort ─────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    let data = [...results];

    if (search) {
      const q = search.toLowerCase();
      data = data.filter(
        (r) =>
          (r.fullName || '').toLowerCase().includes(q) ||
          (r.email || '').toLowerCase().includes(q)
      );
    }
    if (cohortFilter !== 'All') data = data.filter((r) => r.cohort === cohortFilter);

    data.sort((a, b) => {
      let av = a[sortField] ?? '';
      let bv = b[sortField] ?? '';
      if (typeof av === 'string') av = av.toLowerCase();
      if (typeof bv === 'string') bv = bv.toLowerCase();
      if (av < bv) return sortDir === 'asc' ? -1 : 1;
      if (av > bv) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });

    return data;
  }, [results, search, cohortFilter, sortField, sortDir]);

  // ── Stats (Dynamic: changes as filters change) ────────────────────────
  const stats = useMemo(() => {
    if (!filtered.length) return { total: 0, avg: 0, highest: 0 };
    const avg = (filtered.reduce((a, r) => a + (r.score || 0), 0) / filtered.length).toFixed(1);
    const highest = Math.max(...filtered.map((r) => r.score || 0));
    return { total: filtered.length, avg, highest };
  }, [filtered]);


  const handleDelete = (result) => {
    setDeleteModal({ show: true, result, loading: false });
  };

  const confirmDelete = async () => {
    const { result } = deleteModal;
    if (!result) return;

    try {
      setDeleteModal(prev => ({ ...prev, loading: true }));
      const uid = result.uid || result.id;
      
      await deleteDoc(doc(db, CBT_RESULTS, uid));
      await updateDoc(doc(db, CBT_USERS, uid), {
        hasTakenExam: false,
        lastScore: null
      });

      try {
          await deleteDoc(doc(db, CBT_PROGRESS, uid));
      } catch (e) { /* ignore */ }

      setResults(prev => prev.filter(r => (r.uid || r.id) !== uid));
      setDeleteModal({ show: false, result: null, loading: false });
    } catch (err) {
      console.error('Delete error:', err);
      alert('Failed to delete. Please check your connection.');
      setDeleteModal(prev => ({ ...prev, loading: false }));
    }
  };

  const toggleSort = (field) => {
    if (sortField === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortField(field);
      setSortDir('desc');
    }
  };

  // ── Early Returns (AFTER hooks) ─────────────────────────────────────────
  if (authLoading || (isAdmin && loading)) {
    return (
      <HallPage>
        <div className="grid min-h-svh place-content-center justify-items-center gap-4">
          <Loader2 size={48} className="animate-spin text-lamp" aria-hidden="true" />
          <p>Securing session...</p>
        </div>
      </HallPage>
    );
  }

  if (!isAdmin) return null;

  const closeDeleteModal = () => setDeleteModal({ show: false, result: null, loading: false });

  return (
    <HallPage>
      <AdminHeader title="FMA Admin Dashboard" subtitle="CBT &amp; Attendance Administration">
        <div className="flex gap-3 max-sm:w-full max-sm:[&>button]:flex-auto max-sm:[&>button]:px-2">
          <button type="button" onClick={handleLogout} className={QUIET_BUTTON}>
            <LogOut size={20} aria-hidden="true" /> Logout
          </button>
          <button type="button" onClick={() => setShowExportMenu(true)} className={QUIET_BUTTON}>
            <Download size={20} aria-hidden="true" /> Export Results
          </button>
        </div>
      </AdminHeader>

      <main className="px-side pb-16">
        <div className="flex gap-2 border-b border-dim/30">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-13 cursor-pointer border-b-4 px-4 font-semibold transition-colors ${
                activeTab === tab.id ? 'border-lamp text-white' : 'border-transparent text-dim hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'attendance' && <AttendanceAdminTab />}

        {activeTab === 'cbt' && (
          <>
            <dl className="mt-8 grid gap-x-10 gap-y-4 sm:grid-cols-3">
              {[['Total Participants', stats.total], ['Average Score', stats.avg], ['Highest Score', stats.highest]].map(([label, value]) => (
                <div key={label} className="flex items-baseline justify-between gap-4 sm:block">
                  <dt className="text-base text-dim">{label}</dt>
                  <dd className="text-3xl font-semibold text-white tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-8 grid items-end gap-4 sm:grid-cols-[minmax(0,1fr)_14rem]">
              <Field label="Search by name or email">
                <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} className={FIELD} />
              </Field>
              <Field label="Cohort">
                <select value={cohortFilter} onChange={(e) => setCohortFilter(e.target.value)} className={`${FIELD} pl-3`}>
                  <option value="All">All Cohorts</option>
                  {COHORTS.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
                </select>
              </Field>
            </div>
            <p role="status" className="mt-3 text-base text-dim">
              {filtered.length} result{filtered.length !== 1 ? 's' : ''}
            </p>

            {/* Below 1280px every row becomes a small block, so nothing is hidden at the side. */}
            <table className="mt-4 w-full text-left text-base max-xl:block">
              <thead className="max-xl:block">
                <tr className="max-xl:flex max-xl:flex-wrap max-xl:gap-x-5">
                  {COLUMNS.map(({ label, field }) => {
                    const isSorted = field && sortField === field;
                    const SortIcon = isSorted && sortDir === 'asc' ? ChevronUp : ChevronDown;
                    return (
                      <th key={label} aria-sort={isSorted ? (sortDir === 'asc' ? 'ascending' : 'descending') : undefined} className={`font-semibold text-dim xl:pr-4 ${field ? '' : 'max-xl:hidden'}`}>
                        {field ? (
                          <button type="button" onClick={() => toggleSort(field)} className={`flex min-h-11 cursor-pointer items-center gap-1 whitespace-nowrap hover:text-white ${isSorted ? 'text-lamp' : ''}`}>
                            {label} <SortIcon size={16} aria-hidden="true" />
                          </button>
                        ) : label}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="max-xl:block">
                {filtered.map((r, i) => {
                  const dt = r.submittedAt ? new Date(r.submittedAt) : null;
                  return (
                    <tr key={r.id} className="border-t border-dim/30 max-xl:grid max-xl:grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,1fr)] max-xl:gap-y-1 max-xl:py-4 xl:[&>td]:py-2">
                      <td className="text-dim tabular-nums xl:pr-4">{i + 1}</td>
                      <td className="text-lg leading-snug font-semibold text-white wrap-anywhere max-xl:col-span-2 xl:pr-4">{r.fullName || '-'}</td>
                      <td className="wrap-anywhere max-xl:col-span-2 max-xl:col-start-2 xl:pr-4">{r.email || '-'}</td>
                      <td className="max-xl:col-start-2 xl:pr-4">{r.cohort || '-'}</td>
                      {/* A score below half is lamp yellow. */}
                      <td className={`text-lg font-semibold whitespace-nowrap tabular-nums xl:pr-4 ${(r.score || 0) >= 30 ? 'text-white' : 'text-lamp'}`}>
                        {r.score ?? '-'}<span className="ml-0.5 text-base font-normal text-dim">/ 60</span>
                      </td>
                      <td className="max-xl:col-start-2 xl:pr-4">
                        <span className="flex items-center gap-1.5"><Clock size={16} className="shrink-0 text-dim" aria-hidden="true" /> {r.duration || '-'}</span>
                      </td>
                      <td className="xl:pr-4">
                        {dt ? <>{dt.toLocaleDateString()} <span className="block text-dim">{dt.toLocaleTimeString()}</span></> : '-'}
                      </td>
                      <td className={`self-center max-xl:col-start-2 xl:pr-4 ${r.autoSubmitted ? 'text-lamp' : ''}`}>
                        <span className="text-dim xl:hidden">Submit: </span>{r.autoSubmitted ? 'Auto' : 'Manual'}
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => handleDelete(r)}
                          title="Delete result & reset user status"
                          aria-label={`Delete result & reset user status: ${r.fullName}`}
                          className="grid size-11 cursor-pointer place-items-center border border-dim/60 text-cream hover:border-cream hover:text-white"
                        >
                          <Trash2 size={18} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr className="border-t border-dim/30 max-xl:block">
                    <td colSpan={9} className="py-10 max-xl:block">No results found for the selected filters.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </>
        )}
      </main>

      {showExportMenu && (
        <Popup title="Export Results" onClose={() => setShowExportMenu(false)}>
          <div className="mt-6 grid gap-3">
            {EXPORTS.map(({ label, icon: Icon, action }) => (
              <button key={label} type="button" onClick={() => { action(filtered); setShowExportMenu(false); }} className={QUIET_BUTTON}>
                <Icon size={20} aria-hidden="true" /> {label}
              </button>
            ))}
          </div>
        </Popup>
      )}

      {deleteModal.show && (
        <Popup title="Are you sure?" busy={deleteModal.loading} onClose={closeDeleteModal}>
          <p className="mt-3">
            You are about to delete the result for <strong className="font-semibold text-white">{deleteModal.result?.fullName}</strong>.{' '}
            This will reset their exam status and allow them to <strong className="font-semibold text-lamp">retake the test</strong>, but only on their cohort's exam day.
          </p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <button type="button" disabled={deleteModal.loading} onClick={closeDeleteModal} className={QUIET_BUTTON}>Cancel</button>
            <button type="button" disabled={deleteModal.loading} onClick={confirmDelete} className={MAIN_BUTTON}>
              {deleteModal.loading && <Loader2 size={20} className="animate-spin" aria-hidden="true" />} Yes, Delete &amp; Reset
            </button>
          </div>
        </Popup>
      )}
    </HallPage>
  );
};

export default CbtAdminDashboard;
