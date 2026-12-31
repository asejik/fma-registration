import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { ADMIN_EMAIL, ADMIN_USERNAME, auth } from '../../services/firebase';
import { Loader2, Lock } from 'lucide-react';
import CbtHeader, { CbtFooter } from '../../components/CbtHeader';
import Field, { FIELD, PasswordField } from '../../components/Field';
import HallPage, { MAIN_BUTTON } from '../../components/HallPage';

const CbtAdminLoginPage = () => {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setStatus('loading');

    if (username.toLowerCase().trim() !== ADMIN_USERNAME) {
        setErrorMsg('Access denied. This portal is for administrators only.');
        setStatus('error');
        return;
    }

    try {
      await signInWithEmailAndPassword(auth, ADMIN_EMAIL, password);
      // Success - we'll check the email again in the Dashboard to be safe
      navigate('/cbt/admin');
    } catch (err) {
      console.error(err);
      setErrorMsg('Invalid admin credentials. Please try again.');
      setStatus('error');
    }
  };

  return (
    <HallPage>
      <CbtHeader />

      <main className="grid gap-10 px-side pb-16 lg:grid-cols-2 lg:gap-20">
        <div>
          <h1 className="font-display text-[clamp(2.25rem,5vw,4.5rem)] leading-[1.06] text-balance">Admin Gateway</h1>
          <p className="mt-3 text-xl">Authorized personnel only.</p>
        </div>

        <form onSubmit={handleLogin} className="grid gap-5 lg:pt-3">
          <Field label="Username">
            <input value={username} onChange={(e) => setUsername(e.target.value)} required autoComplete="username" autoCapitalize="none" className={FIELD} />
          </Field>
          <PasswordField label="Password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />

          <p role="alert" className="text-lamp empty:hidden">{errorMsg}</p>

          <button type="submit" disabled={status === 'loading'} className={MAIN_BUTTON}>
            {status === 'loading' ? <Loader2 size={20} className="animate-spin" aria-hidden="true" /> : <Lock size={20} aria-hidden="true" />}
            Access Dashboard
          </button>
        </form>
      </main>

      <CbtFooter />
    </HallPage>
  );
};

export default CbtAdminLoginPage;
