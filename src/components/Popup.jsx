import React, { useId, useLayoutEffect, useRef } from 'react';
import { X } from 'lucide-react';

// Render it to open it. `onClose` runs for Escape, the X button and a click outside, but not while `busy`.
const Popup = ({ title, busy, onClose, children }) => {
  const ref = useRef(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close(); // Returns the focus to the button that opened it.
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => busy && e.preventDefault()}
      onClick={(e) => e.target === ref.current && !busy && ref.current.close()}
      onClose={() => ref.current && !ref.current.open && onClose()}
      className="m-auto w-[calc(100%-2rem)] max-w-lg bg-wall text-cream backdrop:bg-black/80"
    >
      <div className="relative p-6 sm:p-8">
        <h2 id={titleId} className="pr-11 font-display text-3xl leading-tight">{title}</h2>
        {children}
        {/* Last, so that the first field or button gets the focus when the pop-up opens. */}
        <button type="button" aria-label="Close" disabled={busy} onClick={() => ref.current.close()} className="absolute top-4 right-4 grid size-11 cursor-pointer place-items-center text-dim hover:text-white">
          <X size={24} aria-hidden="true" />
        </button>
      </div>
    </dialog>
  );
};

export default Popup;
