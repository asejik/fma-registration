import React, { useState } from 'react';
import { usePaystackPayment } from 'react-paystack';
import { db } from '../services/firebase';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { Loader2, Lock, ArrowLeft } from 'lucide-react';
import {
  COHORTS, PAYSTACK_SUBACCOUNT, REGISTRATION_OPENS, STUDENTS_COLLECTION,
  findCohort, formatMoney, registrationStatus,
} from '../data/cohorts';
import ConnectionNotice from '../components/ConnectionNotice';
import Lamp, { LampGradients } from '../components/Lamp';
import hall from '../assets/images/hall.webp';
import logo from '../assets/images/fma-logo.webp';

const FIELD = 'min-h-13 w-full border border-dim bg-wall px-4 text-lg text-white scheme-dark';

const Field = ({ label, wide, children }) => (
  <label className={`grid content-start gap-1.5 ${wide ? 'sm:col-span-2' : ''}`}>
    <span>{label}</span>
    {children}
  </label>
);

const RegisterPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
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

  const field = (name) => ({ name, value: formData[name], onChange: handleInputChange, required: true, className: FIELD });

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    if (registrationStatus(cohort) !== 'open') {
      setError(`Registration for ${cohort.name} is now closed.`);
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
      setError('Error saving registration. Please check your connection.');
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
    <div className="min-h-svh bg-night font-body text-lg text-cream antialiased [&_:focus-visible]:outline-3 [&_:focus-visible]:outline-offset-4 [&_:focus-visible]:outline-lamp">

      {isSaving && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-night px-side text-center">
          <Loader2 size={48} className="mb-4 animate-spin text-lamp" />
          <p role="alert" className="font-display text-3xl">Processing Registration...</p>
          <ConnectionNotice saving>
            Keep this page open. Your registration will be saved when the connection returns.
          </ConnectionNotice>
        </div>
      )}

      {/* inert: Enter must not send the form a second time from behind the saving screen. */}
      <div inert={isSaving}>
        <header className="relative h-60 lg:h-80">
          <img src={hall} alt="" className="size-full object-cover object-[50%_78%]" />
          <div className="absolute inset-0 bg-linear-to-b from-night/80 via-night/20 to-night" />
          <div className="absolute inset-x-0 top-0 flex items-center justify-between px-side py-3">
            <Link to="/" className="inline-flex min-h-11 items-center gap-2 font-semibold hover:text-lamp">
              <ArrowLeft size={20} aria-hidden="true" /> Back to Home
            </Link>
            <img src={logo} alt="FMA Logo" width="57" height="60" className="h-15 w-auto" />
          </div>
        </header>

        <main className="px-side pb-20">
          <h1 className="font-display text-[clamp(2.25rem,5vw,4.5rem)] leading-[1.06] text-balance">STUDENT REGISTRATION</h1>
          <p className="mt-3 text-xl text-balance">Secure your seat for the upcoming cohort.</p>

          {!cohort ? (
            <div className="mt-12">
              <h2 className="font-display text-3xl text-lamp">{allClosed ? 'Registration is Closed' : `Registration opens ${REGISTRATION_OPENS}`}</h2>
              {allClosed && (
                <p className="mt-3 max-w-[62ch]">Registration for all 2027 Freedom Ministry Academy cohorts is now closed. Thank you for your interest.</p>
              )}
              <Link to="/" className="mt-8 inline-flex min-h-13 items-center border border-dim px-6 font-semibold transition-transform active:scale-[.97]">
                Back to Home
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-10 grid gap-12 lg:grid-cols-2 lg:gap-20">
              <div className="lg:sticky lg:top-10 lg:self-start">
                <LampGradients />
                <fieldset className="grid grid-cols-4">
                  <legend className="sr-only">Cohort</legend>
                  {COHORTS.map((c) => {
                    const status = registrationStatus(c);
                    const isOpen = status === 'open';
                    const isSelected = c === cohort;

                    return (
                      <label
                        key={c.name}
                        className={`group relative flex flex-col items-center pb-3 text-center transition-colors duration-250 has-focus-visible:outline-3 has-focus-visible:outline-lamp
                          ${isSelected ? 'text-white' : 'text-dim'} ${isOpen ? 'cursor-pointer' : 'pointer-events-none'}`}
                      >
                        <input
                          type="radio"
                          name="cohort"
                          value={c.name}
                          checked={isSelected}
                          onChange={handleInputChange}
                          className="sr-only"
                          disabled={!isOpen}
                        />
                        <Lamp on={isSelected} className="h-44 lg:h-64" />
                        <span className={`font-display text-[clamp(1.125rem,2.2vw,2rem)] leading-tight ${status === 'closed' ? 'line-through' : ''}`}>{c.name.toUpperCase()}</span>
                        <span className="text-base leading-tight">
                          {isOpen ? c.dates.split(' ')[0] : status === 'closed' ? 'CLOSED' : 'NOT OPEN'}
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
                <div aria-live="polite" className="mt-6">
                  <p className="font-display text-[clamp(1.625rem,2.6vw,2.5rem)] leading-tight">{cohort.dates}</p>
                  <p className="mt-1">{cohort.schedule}</p>
                </div>
              </div>

              <div className="grid content-start gap-5 sm:grid-cols-2">
                <Field label="Full Name"><input {...field('fullName')} type="text" autoComplete="name" /></Field>
                <Field label="Email Address"><input {...field('email')} type="email" autoComplete="email" /></Field>
                <Field label="Phone Number"><input {...field('phone')} type="tel" autoComplete="tel" /></Field>
                <Field label="Marital Status">
                  <select {...field('maritalStatus')} className={`${FIELD} pl-3`}>
                    <option value="">Marital Status...</option>
                    <option value="Single">Single</option>
                    <option value="Married">Married</option>
                    <option value="Engaged">Engaged</option>
                  </select>
                </Field>
                <Field label="What do you do?" wide><input {...field('occupation')} type="text" autoComplete="organization-title" /></Field>
                <Field label="City"><input {...field('city')} type="text" autoComplete="address-level2" /></Field>
                <Field label="Address"><input {...field('address')} type="text" autoComplete="address-line1" /></Field>

                <div className="mt-3 sm:col-span-2">
                  <p role="alert" className="text-lamp not-empty:mb-4">{error}</p>
                  <button type="submit" className="min-h-15 w-full cursor-pointer bg-brand px-6 py-2 text-xl font-semibold text-white transition-transform active:scale-[.98]">
                    {isUK ? `SUBMIT REGISTRATION (${formatMoney(cohort.price, cohort.currency)})` : `PAY ${formatMoney(cohort.price, cohort.currency)}`}
                  </button>
                  {!isUK && (
                    <p className="mt-3 flex items-center justify-center gap-2 text-base text-dim">
                      <Lock size={16} aria-hidden="true" /> Secured by Paystack
                    </p>
                  )}
                </div>
              </div>
            </form>
          )}
        </main>
      </div>
    </div>
  );
};

export default RegisterPage;
