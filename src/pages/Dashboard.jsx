import React, { useState, useEffect } from 'react';
import { db } from '../services/firebase';
import { collection, doc, getDocs, query, orderBy, updateDoc } from 'firebase/firestore';
import { Link } from 'react-router-dom';
import { Users, TrendingUp, Clock, CreditCard, Filter } from 'lucide-react';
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

  if (loading) return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-white">Loading Dashboard...</div>;

  if (loadFailed) return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center gap-4 text-white">
      <p>Could not load registrations. Only the admin can see this page.</p>
      <Link to="/cbt/admin-login" className="text-blue-400 underline">Admin login</Link>
    </div>
  );

  const StatCard = ({ title, value, icon: Icon, color }) => (
    <div className="bg-slate-900 border border-white/5 p-6 rounded-2xl">
      <div className="flex justify-between items-start">
        <div>
          <p className="text-slate-400 text-sm font-medium mb-1">{title}</p>
          <h3 className="text-3xl font-black text-white">{value}</h3>
        </div>
        <div className={`p-3 rounded-xl ${color} bg-opacity-20`}>
          <Icon size={24} className={color.replace('bg-', 'text-')} />
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-950 p-8 font-sans text-slate-200">
      <div className="max-w-7xl mx-auto space-y-8">

        {/* Header */}
        <div className="flex justify-between items-center">
            <h1 className="text-2xl font-bold text-white">Admin Dashboard</h1>
            <div className="text-sm text-slate-500">Overview</div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <StatCard title="Total Revenue" value={`${revenue('NGN')} / ${revenue('GBP')}`} icon={CreditCard} color="bg-green-500" />
            <StatCard title="Paid Students" value={paid.length} icon={Users} color="bg-blue-500" />
            <StatCard title="Pending / To Review" value={allStudents.length - paid.length} icon={Clock} color="bg-purple-500" />
            <StatCard title={COHORTS.map(c => c.name).join(' / ')} value={COHORTS.map(c => allStudents.filter(s => s.cohort === c.name).length).join(' / ')} icon={TrendingUp} color="bg-orange-500" />
        </div>

        {/* Registrations Table */}
        <div className="bg-slate-900 border border-white/5 rounded-2xl overflow-hidden">
            <div className="p-6 border-b border-white/5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <h3 className="font-bold text-white">2027 Registrations</h3>

                <div className="flex items-center gap-3">
                    <Filter size={16} className="text-slate-400" />
                    <select
                        value={filterCohort}
                        onChange={(e) => setFilterCohort(e.target.value)}
                        className="bg-slate-950 border border-white/10 rounded-lg px-4 py-2 text-sm text-white focus:outline-none focus:border-blue-500 transition-colors cursor-pointer"
                    >
                        <option value="All">All Locations</option>
                        {COHORTS.map(c => <option key={c.name} value={c.name}>{c.name} Only</option>)}
                    </select>
                </div>
            </div>

            <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-400">
                    <thead className="bg-slate-950 text-slate-200 uppercase tracking-wider font-bold">
                        <tr>
                            <th className="p-4">S/N</th>
                            <th className="p-4">Name</th>
                            <th className="p-4">Email</th>
                            <th className="p-4">Cohort</th>
                            <th className="p-4">Amount</th>
                            <th className="p-4">Status</th>
                            <th className="p-4">Date</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                        {filteredStudents.map((student, index) => (
                            <tr key={student.id} className="hover:bg-white/5 transition-colors">
                                <td className="p-4 font-mono text-slate-500">{index + 1}</td>
                                <td className="p-4 font-medium text-white">{student.fullName}</td>
                                <td className="p-4">{student.email}</td>
                                <td className="p-4">
                                    <span className={`px-2 py-1 rounded text-xs font-bold ${
                                        student.cohort === 'Lagos' ? 'bg-blue-500/20 text-blue-400' :
                                        student.cohort === 'UK' ? 'bg-red-500/20 text-red-400' :
                                        student.cohort === 'Abuja' ? 'bg-emerald-500/20 text-emerald-400' :
                                        'bg-purple-500/20 text-purple-400'
                                    }`}>
                                        {student.cohort}
                                    </span>
                                </td>
                                <td className="p-4 text-green-400">
                                    {formatMoney(student.amountPaid, student.currency)}
                                </td>
                                <td className={`p-4 uppercase text-xs font-bold ${student.status === 'paid' ? 'text-green-400' : 'text-amber-400'}`}>
                                    {student.status}
                                    {student.status === 'pending' && (
                                        <button
                                            type="button"
                                            onClick={() => markPaid(student)}
                                            className="ml-3 px-3 py-1 rounded-lg bg-green-600 hover:bg-green-500 text-white normal-case whitespace-nowrap transition-colors"
                                        >
                                            Mark as paid
                                        </button>
                                    )}
                                </td>
                                <td className="p-4">{student.dateString ? new Date(student.dateString).toLocaleDateString() : 'N/A'}</td>
                            </tr>
                        ))}
                        {filteredStudents.length === 0 && (
                            <tr>
                                <td colSpan="7" className="p-8 text-center text-slate-500">
                                    No registrations found for this location.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>

      </div>
    </div>
  );
};

export default Dashboard;