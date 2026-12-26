import { useEffect, useId, useRef } from 'react';

export default function Modal({ title, onClose, children }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="sheet p-5 text-ink"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id={titleId} className="text-xl">{title}</h2>
        <button type="button" className="btn-text" onClick={onClose}>Close</button>
      </div>
      {children}
    </dialog>
  );
}
