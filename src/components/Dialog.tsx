import { useEffect, useId, useRef, type ReactNode } from 'react';

interface Props { title: string; onClose: () => void; children: ReactNode }

export function Dialog({ title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog ref={ref} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <header className="row">
        <h2 id={titleId}>{title}</h2>
        <button type="button" className="quiet" onClick={onClose}>Close</button>
      </header>
      {children}
    </dialog>
  );
}
