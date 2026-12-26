import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { WifiOff } from 'lucide-react';

const SLOW_AFTER_MS = 10_000;

const subscribe = (onChange) => {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
};

// Firestore writes do not fail without a connection, they wait for it. This tells people what is happening.
const ConnectionNotice = ({ saving, children }) => {
  const isOnline = useSyncExternalStore(subscribe, () => navigator.onLine);
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    if (!saving) return;
    const timer = setTimeout(() => setIsSlow(true), SLOW_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setIsSlow(false);
    };
  }, [saving]);

  const isVisible = !isOnline || isSlow;

  return (
    <div role="status" className={isVisible ? 'h-28 w-full shrink-0' : ''}>
      {isVisible && (
        <div className="fixed inset-x-0 bottom-0 z-[110] bg-lamp text-night px-4 py-4 flex items-center justify-center gap-3">
          <WifiOff size={24} className="shrink-0" aria-hidden="true" />
          <p className="max-w-xl text-left text-base">
            <strong>{isOnline ? 'We cannot reach the server.' : 'You are offline.'}</strong> {children}
          </p>
        </div>
      )}
    </div>
  );
};

export default ConnectionNotice;
