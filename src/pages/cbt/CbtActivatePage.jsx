import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  createUserWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  setDoc,
} from 'firebase/firestore';
import { auth, db } from '../../services/firebase';
import { CBT_USERS, COHORTS, STUDENTS_COLLECTION } from '../../data/cohorts';
import { Loader2 } from 'lucide-react';
import CbtHeader, { CbtFooter } from '../../components/CbtHeader';
import Field, { FIELD, PasswordField } from '../../components/Field';
import HallPage, { MAIN_BUTTON } from '../../components/HallPage';
import { CohortLamp, LampGradients } from '../../components/Lamp';

const CbtActivatePage = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: '',
    cohort: '',
    password: '',
    confirmPassword: '',
  });
  const [status, setStatus] = useState('idle'); // idle | loading | success | error
  const [errorMsg, setErrorMsg] = useState('');

  const handleChange = (e) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!formData.email || !formData.cohort || !formData.password) {
      setErrorMsg('Please fill in all required fields.');
      return;
    }
    if (formData.password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (formData.password !== formData.confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setStatus('loading');

    try {
      // 1. Create Firebase Auth account FIRST
      // This is necessary because our security rules require the user to be authenticated
      // to read their own registration.
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        formData.email.toLowerCase().trim(),
        formData.password
      );
      const user = userCredential.user;

      // 2. Verify the participant exists in Firestore (paid 2027 registrations)
      const studentsRef = collection(db, STUDENTS_COLLECTION);
      const q = query(
        studentsRef,
        where('email', '==', formData.email.toLowerCase().trim()),
        where('cohort', '==', formData.cohort),
        where('status', '==', 'paid')
      );
      
      let snapshot;
      try {
        snapshot = await getDocs(q);
      } catch (readError) {
        // If read fails (e.g. still permission denied), clean up the user and rethrow
        await user.delete();
        throw readError;
      }

      if (snapshot.empty) {
        // Clean up: delete the Auth account if no student record exists
        await user.delete();
        setErrorMsg(
          'No paid registration found for this email and cohort. Please ensure you used your registered email and selected the correct cohort.'
        );
        setStatus('error');
        return;
      }

      // 3. Get fullName from the student record
      const studentDoc = snapshot.docs[0].data();

      // 4. Update auth display name
      await updateProfile(user, { displayName: studentDoc.fullName || '' });

      // 5. Save CBT user profile in Firestore
      await setDoc(doc(db, CBT_USERS, user.uid), {
        uid: user.uid,
        fullName: studentDoc.fullName || '',
        email: formData.email.toLowerCase().trim(),
        cohort: formData.cohort,
        activated: true,
        createdAt: new Date().toISOString(),
        hasTakenExam: false,
      });

      setStatus('success');
      setTimeout(() => navigate('/cbt/login'), 2500);
    } catch (err) {
      console.error(err);
      if (err.code === 'auth/email-already-in-use') {
        setErrorMsg(
          'An account already exists for this email. Please log in instead.'
        );
      } else if (err.code === 'auth/invalid-email') {
        setErrorMsg('Please enter a valid email address.');
      } else {
        setErrorMsg(
          err.message || 'An error occurred. Please try again.'
        );
      }
      setStatus('error');
    }
  };

  return (
    <HallPage>
      <CbtHeader title="FMA CBT Portal" />

      <main className="px-side pb-16">
        <h1 className="font-display text-[clamp(2.25rem,5vw,4.5rem)] leading-[1.06] text-balance">Activate CBT Account</h1>
        <p className="mt-3 text-xl text-balance">Use your registered email address to set up your exam account.</p>

        {status === 'success' ? (
          <div role="status" className="mt-12">
            <h2 className="font-display text-3xl text-lamp">Account Activated!</h2>
            <p className="mt-3 max-w-[62ch]">Your CBT account has been activated. Redirecting you to the login page…</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-10 grid gap-10 lg:grid-cols-2 lg:gap-20">
            <div>
              <LampGradients />
              <fieldset className="grid grid-cols-4">
                <legend className="mb-3">Cohort</legend>
                {COHORTS.map(({ name }) => (
                  <CohortLamp key={name} name={name} on={formData.cohort === name} onChange={handleChange}>
                    <span className="font-display text-[clamp(1.25rem,2.2vw,2rem)] leading-tight">{name}</span>
                  </CohortLamp>
                ))}
              </fieldset>
            </div>

            <div className="grid content-start gap-5">
              <Field label="Registered Email">
                <input name="email" type="email" value={formData.email} onChange={handleChange} required autoComplete="username" placeholder="yourname@email.com" className={FIELD} />
              </Field>
              <PasswordField label="Create Password" name="password" value={formData.password} onChange={handleChange} required autoComplete="new-password" placeholder="Minimum 6 characters" />
              <PasswordField label="Confirm Password" name="confirmPassword" value={formData.confirmPassword} onChange={handleChange} required autoComplete="new-password" placeholder="Re-enter your password" />

              <p role="alert" className="max-w-[62ch] text-lamp empty:hidden">{errorMsg}</p>

              <button type="submit" disabled={status === 'loading'} className={MAIN_BUTTON}>
                {status === 'loading' ? <><Loader2 size={20} className="animate-spin" aria-hidden="true" /> Activating Account…</> : 'Activate My Account'}
              </button>

              <p>
                Already activated?{' '}
                <Link to="/cbt/login" className="inline-flex min-h-11 items-center font-semibold text-white underline decoration-lamp decoration-2 underline-offset-4 hover:text-lamp">Log in here</Link>
              </p>
            </div>
          </form>
        )}
      </main>

      <CbtFooter />
    </HallPage>
  );
};

export default CbtActivatePage;
