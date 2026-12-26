import React, { useId, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export const FIELD = 'min-h-13 w-full border border-dim bg-wall px-4 text-lg text-white placeholder:text-dim scheme-dark';

const Field = ({ label, wide, children }) => (
  <label className={`grid content-start gap-1.5 ${wide ? 'sm:col-span-2' : ''}`}>
    <span>{label}</span>
    {children}
  </label>
);

export const PasswordField = ({ label, ...input }) => {
  const id = useId();
  const [isVisible, setIsVisible] = useState(false);
  const Icon = isVisible ? EyeOff : Eye;

  return (
    <div className="grid gap-1.5">
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        <input {...input} id={id} type={isVisible ? 'text' : 'password'} className={`${FIELD} pr-14`} />
        <button
          type="button"
          aria-label={isVisible ? 'Hide password' : 'Show password'}
          onClick={() => setIsVisible(!isVisible)}
          className="absolute inset-y-0 right-0 grid w-13 cursor-pointer place-items-center text-dim hover:text-white"
        >
          <Icon size={20} aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};

export default Field;
