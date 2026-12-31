import React, { useState, useEffect } from 'react';
import { db } from '../services/firebase';
import { collection, doc, getDocs, query, orderBy, updateDoc } from 'firebase/firestore';
import { Link } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AdminHeader } from '../components/CbtHeader';
import Field, { FIELD } from '../components/Field';
import HallPage, { QUIET_BUTTON } from '../components/HallPage';
import { COHORTS, STUDENTS_COLLECTION, formatMoney } from '../data/cohorts';

const Dashboard = () => {
  const [allStudents, setAllStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [filterCohort, setFilterCohort] = useState('All');

  useEffect(() => {
    const fetchData = async () => {
      try {
        const snapshot = await getDocs(query(collection(db, STUDENTS_COLLECTION), orderBy("registeredAt", "desc")));
        setAllStudents(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
        setLoadFailed(true);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const markPaid = async (student) => {
    const amount = formatMoney(student.amountPaid, student.currency);
    if (!window.confirm(`Has ${amount} from ${student.fullName} arrived in the bank account?`)) return;
    try {
      await updateDoc(doc(db, STUDENTS_COLLECTION, student.id), { status: 'paid' });
      setAllStudents(prev => prev.map(s => s.id === student.id ? { ...s, status: 'paid' } : s));
    } catch (error) {
      console.error("Error marking as paid:", error);
      alert(`${student.fullName} was not marked as paid. Check your connection and try again.`);
    }
  };

  const paid = allStudents.filter(s => s.status === 'paid');
  const revenue = (currency) => formatMoney(
    paid.filter(s => s.currency === currency).reduce((sum, s) => sum + s.amountPaid, 0), currency
  );

  const filteredStudents = filterCohort === 'All'
    ? allStudents
    : allStudents.filter(student => student.cohort === filterCohort);

  if (loading) return (
    <HallPage>
      <div className="grid min-h-svh place-content-center justify-items-center gap-4">
        <Loader2 size={48} className="animate-spin text-lamp" aria-hidden="true" />
        <p>Loading Dashboard...</p>
      </div>
    </HallPage>
  );

  if (loadFailed) return (
    <HallPage>
      <main className="grid min-h-svh place-content-center justify-items-center gap-6 px-side text-center">
        <h1 className="text-xl text-balance">Could not load registrations. Only the admin can see this page.</h1>
        <Link to="/cbt/admin-login" className={QUIET_BUTTON}>Admin login</Link>
      </main>
    </HallPage>
  );

  const stats = [
    ['Total Revenue', `${revenue('NGN')} / ${revenue('GBP')}`],
    ['Paid Students', paid.length],
    ['Pending / To Review', allStudents.length - paid.length],
    [COHORTS.map(c => c.name).join(' / '), COHORTS.map(c => allStudents.filter(s => s.cohort === c.name).length).join(' / ')],
  ];

  return (
    <HallPage>
      <AdminHeader title="Admin Dashboard" subtitle="Overview" />

      <main className="px-side pb-16">
        <dl className="grid gap-x-10 gap-y-4 border-y border-dim/30 py-6 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map(([label, value]) => (
            <div key={label}>
              <dt className="text-base text-dim">{label}</dt>
              <dd className="text-3xl font-semibold text-white tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-12 flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-display text-3xl">2027 Registrations</h2>
          <div className="w-full sm:w-56">
            <Field label="Cohort">
              <select value={filterCohort} onChange={(e) => setFilterCohort(e.target.value)} className={`${FIELD} pl-3`}>
                <option value="All">All Locations</option>
                {COHORTS.map(c => <option key={c.name} value={c.name}>{c.name} Only</option>)}
              </select>
            </Field>
          </div>
        </div>

        {/* Below 1280px every row becomes a small block, so the status is never hidden at the side. */}
        <table className="mt-6 w-full text-left text-base max-xl:block">
          <thead className="max-xl:sr-only">
            <tr className="text-dim">
              {['S/N', 'Name', 'Email', 'Cohort', 'Amount', 'Status', 'Date'].map((label) => (
                <th key={label} className="py-3 pr-4 font-semibold">{label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="max-xl:block">
            {filteredStudents.map((student, index) => (
              <tr key={student.id} className="border-t border-dim/30 max-xl:grid max-xl:grid-cols-[2.5rem_minmax(0,1fr)_minmax(0,1fr)] max-xl:gap-y-1 max-xl:py-4 xl:[&>td]:py-2">
                <td className="text-dim tabular-nums xl:pr-4">{index + 1}</td>
                <td className="text-lg leading-snug font-semibold text-white wrap-anywhere max-xl:col-span-2 xl:pr-4">{student.fullName}</td>
                <td className="wrap-anywhere max-xl:col-span-2 max-xl:col-start-2 xl:pr-4">{student.email}</td>
                <td className="max-xl:col-start-2 xl:pr-4">{student.cohort}</td>
                <td className="tabular-nums xl:pr-4">{formatMoney(student.amountPaid, student.currency)}</td>
                {/* Lamp yellow: still needs the admin. */}
                <td className={`font-semibold max-xl:col-start-2 xl:pr-4 ${student.status === 'paid' ? 'text-white' : 'text-lamp'}`}>
                  <span className="mr-4 uppercase">{student.status}</span>
                  {student.status === 'pending' && (
                    <button type="button" onClick={() => markPaid(student)} className="min-h-11 max-xl:my-1 cursor-pointer bg-brand px-4 whitespace-nowrap text-white transition-transform active:scale-[.97]">
                      Mark as paid
                    </button>
                  )}
                </td>
                <td>{student.dateString ? new Date(student.dateString).toLocaleDateString() : 'N/A'}</td>
              </tr>
            ))}
            {filteredStudents.length === 0 && (
              <tr className="border-t border-dim/30 max-xl:block">
                <td colSpan="7" className="py-10 text-lg max-xl:block">No registrations found for this location.</td>
              </tr>
            )}
          </tbody>
        </table>
      </main>
    </HallPage>
  );
};

export default Dashboard;
