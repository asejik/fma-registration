import React, { useState } from 'react';
import { usePaystackPayment } from 'react-paystack';
import { db } from '../services/firebase';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { Loader2, AlertCircle, ArrowLeft, Globe } from 'lucide-react';
import {
  COHORTS, PAYSTACK_SUBACCOUNT, REGISTRATION_OPENS, STUDENTS_COLLECTION,
  findCohort, formatMoney, registrationStatus,
} from '../data/cohorts';
import ConnectionNotice from '../components/ConnectionNotice';

const RegisterPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [isSaving, setIsSaving] = useState(false);
  const payWithPaystack = usePaystackPayment({ publicKey: import.meta.env.VITE_PAYSTACK_PUBLIC_KEY });

  const openCohorts = COHORTS.filter((c) => registrationStatus(c) === 'open');
  const allClosed = COHORTS.every((c) => registrationStatus(c) === 'closed');

  const [formData, setFormData] = useState({
    fullName: '', email: '', phone: '', address: '',
    city: '', maritalStatus: '', occupation: '',
    cohort: (openCohorts.find((c) => c.name === searchParams.get('cohort')) ?? openCohorts[0])?.name
  });

  const cohort = findCohort(formData.cohort);
  const isUK = formData.cohort === 'UK';

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (registrationStatus(cohort) !== 'open') {
      alert(`Registration for ${cohort.name} is now closed.`);
      return;
    }

    const student = Object.fromEntries(Object.entries(formData).map(([key, value]) => [key, value.trim()]));
    // CBT activation looks students up by lowercase email.
    student.email = student.email.toLowerCase();

    if (isUK) saveUKRegistration(student);
    else payOnline(student);
  };

  // api/paystack-webhook.js saves the registration once Paystack confirms the payment.
  const payOnline = (student) => {
    payWithPaystack({
      config: {
        email: student.email,
        amount: cohort.price * 100,
        currency: cohort.currency,
        subaccount: PAYSTACK_SUBACCOUNT,
        metadata: {
          ...student,
          custom_fields: [
            { display_name: "Cohort", variable_name: "cohort", value: student.cohort },
            { display_name: "Full Name", variable_name: "full_name", value: student.fullName },
            { display_name: "Phone", variable_name: "phone", value: student.phone }
          ]
        }
      },
      onSuccess: () => navigate('/success')
    });
  };

  const saveUKRegistration = async (student) => {
    setIsSaving(true);
    const registration = {
      ...student,
      paymentReference: 'PENDING_TRANSFER',
      amountPaid: cohort.price,
      status: 'pending',
      currency: cohort.currency,
      dateString: new Date().toISOString()
    };

    try {
      await addDoc(collection(db, STUDENTS_COLLECTION), { ...registration, registeredAt: serverTimestamp() });
    } catch (error) {
      console.error(error);
      setIsSaving(false);
      alert("Error saving registration. Please check your connection.");
      return;
    }

    // Already saved, so a spreadsheet failure must not make the student register twice.
    await fetch(import.meta.env.VITE_REGISTRATION_SHEET_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(registration)
    }).catch((error) => console.error('Spreadsheet sync failed:', error));

    navigate('/uk-success');
  };

  return (
    <div className="min-h-screen bg-slate-950 py-20 px-4 flex justify-center items-center relative overflow-hidden">

      <Link to="/" className="absolute top-8 left-8 text-slate-400 hover:text-white flex items-center gap-2 transition-colors z-20">
        <ArrowLeft size={20} /> Back to Home
      </Link>

      {isSaving && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-md flex flex-col items-center justify-center z-[100]">
            <Loader2 size={48} className="text-blue-500 animate-spin mb-4" />
            <h3 className="text-xl font-bold text-white">Processing Registration...</h3>
            <ConnectionNotice saving>
              Keep this page open. Your registration will be saved when the connection returns.
            </ConnectionNotice>
        </div>
      )}

      <div className="absolute top-1/4 right-0 w-[500px] h-[500px] bg-blue-600/10 blur-[120px] rounded-full pointer-events-none" />

      <div className="relative z-10 w-full max-w-3xl bg-slate-900/80 backdrop-blur-xl border border-white/10 rounded-3xl shadow-2xl overflow-hidden">

        <div className="bg-gradient-to-r from-blue-900/50 to-slate-900/50 p-8 border-b border-white/5 text-center">
            <h1 className="text-3xl font-black text-white tracking-tight">STUDENT REGISTRATION</h1>
            <p className="text-slate-400 mt-2">Secure your seat for the upcoming cohort.</p>
        </div>

        {!cohort ? (
          <div className="p-10 flex flex-col items-center justify-center text-center gap-6">
            <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center">
              <AlertCircle size={32} className="text-slate-500" />
            </div>
            <div>
              <h2 className="text-2xl font-black text-white mb-2">{allClosed ? 'Registration is Closed' : `Registration opens ${REGISTRATION_OPENS}`}</h2>
              <p className="text-slate-400 max-w-sm">
                {allClosed
                  ? 'Registration for all 2027 Freedom Ministry Academy cohorts is now closed. Thank you for your interest.'
                  : 'Four Freedom Ministry Academy cohorts are coming in 2027: Lagos, UK, Ilorin and Abuja.'}
              </p>
            </div>
            <Link to="/" className="mt-2 px-8 py-3 rounded-full bg-slate-800 border border-white/10 text-slate-300 hover:text-white hover:bg-slate-700 transition-all font-semibold">
              Back to Home
            </Link>
          </div>
        ) : (

        <form onSubmit={handleSubmit} className="p-8 md:p-10 space-y-8">
            <div className="grid md:grid-cols-2 gap-4">
                <input name="fullName" value={formData.fullName} onChange={handleInputChange} required type="text" className="bg-slate-950 border border-white/10 rounded-xl p-3 text-white focus:border-blue-500 outline-none" placeholder="Full Name" />
                <input name="email" value={formData.email} onChange={handleInputChange} required type="email" className="bg-slate-950 border border-white/10 rounded-xl p-3 text-white focus:border-blue-500 outline-none" placeholder="Email Address" />
                <input name="phone" value={formData.phone} onChange={handleInputChange} required type="tel" className="bg-slate-950 border border-white/10 rounded-xl p-3 text-white focus:border-blue-500 outline-none" placeholder="Phone Number" />
                <select name="maritalStatus" value={formData.maritalStatus} onChange={handleInputChange} required className="bg-slate-950 border border-white/10 rounded-xl p-3 text-white focus:border-blue-500 outline-none">
                    <option value="">Marital Status...</option>
                    <option value="Single">Single</option>
                    <option value="Married">Married</option>
                    <option value="Engaged">Engaged</option>
                </select>
            </div>

            <div className="space-y-2">
                 <input name="occupation" value={formData.occupation} onChange={handleInputChange} required type="text" className="w-full bg-slate-950 border border-white/10 rounded-xl p-3 text-white focus:border-blue-500 outline-none" placeholder="What do you do?" />
            </div>

            <div className="grid md:grid-cols-2 gap-4">
                <input name="city" value={formData.city} onChange={handleInputChange} required type="text" className="bg-slate-950 border border-white/10 rounded-xl p-3 text-white focus:border-blue-500 outline-none" placeholder="City" />
                <input name="address" value={formData.address} onChange={handleInputChange} required type="text" className="bg-slate-950 border border-white/10 rounded-xl p-3 text-white focus:border-blue-500 outline-none" placeholder="Address" />
            </div>

            <fieldset className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <legend className="sr-only">Cohort</legend>
                {COHORTS.map((c) => {
                    const status = registrationStatus(c);
                    const isOpen = status === 'open';

                    return (
                        <label
                            key={c.name}
                            className={`border rounded-xl p-4 flex flex-col items-center justify-center gap-1 transition-all focus-within:ring-2 focus-within:ring-blue-400
                                ${!isOpen ? 'opacity-40 cursor-not-allowed bg-slate-950 border-white/5'
                                : formData.cohort === c.name ? 'bg-blue-600/20 border-blue-500 cursor-pointer'
                                : 'bg-slate-950 border-white/10 hover:border-white/30 cursor-pointer'}`
                            }
                        >
                            <input
                                type="radio"
                                name="cohort"
                                value={c.name}
                                checked={formData.cohort === c.name}
                                onChange={handleInputChange}
                                className="sr-only"
                                disabled={!isOpen}
                            />
                            <span className={`font-bold uppercase flex items-center gap-2 ${status === 'closed' ? 'text-slate-500 line-through' : 'text-white'}`}>
                                {c.name === 'UK' && <Globe size={14}/>} {c.name}
                            </span>
                            <span className="text-[10px] text-slate-400 font-bold text-center">
                                {isOpen ? c.dates : status === 'closed' ? 'CLOSED' : 'COMING SOON'}
                            </span>
                        </label>
                    );
                })}
            </fieldset>

            <div className="space-y-2">
                <button
                    type="submit"
                    className={`w-full bg-gradient-to-r text-white font-black text-lg py-5 rounded-xl shadow-lg transform transition-all active:scale-[0.98] flex justify-center items-center gap-3 ${
                        isUK ? 'from-red-600 to-pink-600 hover:from-red-500 hover:to-pink-500'
                        : 'from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500'}`}
                >
                    {isUK ? 'SUBMIT REGISTRATION' : 'PAY'} {formatMoney(cohort.price, cohort.currency)}
                </button>
                {!isUK && (
                    <p className="text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                        <AlertCircle size={12}/> Secured by Paystack
                    </p>
                )}
            </div>

        </form>
        )}
      </div>
    </div>
  );
};

export default RegisterPage;