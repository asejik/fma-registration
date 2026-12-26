import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { auth } from '../../services/firebase';
import { Loader2 } from 'lucide-react';
import CbtHeader, { CbtFooter } from '../../components/CbtHeader';
import Field, { FIELD, PasswordField } from '../../components/Field';
import HallPage, { MAIN_BUTTON } from '../../components/HallPage';

const CbtLoginPage = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('idle'); // idle | loading | error
  const [errorMsg, setErrorMsg] = useState('');
  const [resetSent, setResetSent] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setResetSent(false);
    setStatus('loading');

    try {
      await signInWithEmailAndPassword(auth, email.toLowerCase().trim(), password);
      navigate('/cbt/welcome');
    } catch (err) {
      console.error(err);
      if (
        err.code === 'auth/user-not-found' ||
        err.code === 'auth/wrong-password' ||
        err.code === 'auth/invalid-credential'
      ) {
        setErrorMsg('Invalid email or password. Please try again.');
      } else if (err.code === 'auth/too-many-requests') {
        setErrorMsg('Too many failed attempts. Please try again later.');
      } else {
        setErrorMsg(err.message || 'Login failed. Please try again.');
      }
      setStatus('error');
    }
  };

  const handleForgotPassword = async () => {
    setResetSent(false);
    if (!email) {
      setErrorMsg('Please enter your email address first.');
      setStatus('error');
      return;
    }
    setResetLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.toLowerCase().trim());
      setResetSent(true);
      setErrorMsg('');
      setStatus('idle');
    } catch (err) {
      setErrorMsg('Could not send reset email. Please check the address and try again.');
      setStatus('error');
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <HallPage>
      <CbtHeader title="FMA CBT Portal" />

      <main className="grid gap-10 px-side pb-16 lg:grid-cols-2 lg:gap-20">
        <div>
          <h1 className="font-display text-[clamp(2.25rem,5vw,4.5rem)] leading-[1.06] text-balance">Participant Login</h1>
          <p className="mt-3 text-xl text-balance">Sign in to access your Computer-Based Test.</p>
        </div>

        <form onSubmit={handleLogin} className="grid gap-5 lg:pt-3">
          <Field label="Email Address">
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" placeholder="yourname@email.com" className={FIELD} />
          </Field>

          <div>
            <PasswordField label="Password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" placeholder="Enter your password" />
            <button type="button" onClick={handleForgotPassword} disabled={resetLoading} className="ml-auto flex min-h-11 cursor-pointer items-center font-semibold text-white underline decoration-lamp decoration-2 underline-offset-4 hover:text-lamp">
              {resetLoading ? 'Sending…' : 'Forgot password?'}
            </button>
          </div>

          <p role="alert" className="text-lamp empty:hidden">{errorMsg}</p>
          <p role="status" className="text-lamp empty:hidden">{resetSent && 'Password reset email sent! Check your inbox.'}</p>

          <button type="submit" disabled={status === 'loading'} className={MAIN_BUTTON}>
            {status === 'loading' ? <><Loader2 size={20} className="animate-spin" aria-hidden="true" /> Signing In…</> : 'Sign In to Exam Portal'}
          </button>

          <p>
            Don&apos;t have an account?{' '}
            <Link to="/cbt/activate" className="inline-flex min-h-11 items-center font-semibold text-white underline decoration-lamp decoration-2 underline-offset-4 hover:text-lamp">Activate here</Link>
          </p>
        </form>
      </main>

      <CbtFooter />
    </HallPage>
  );
};

export default CbtLoginPage;
