import { useState } from 'react';

/** Two taps to delete, so a stray touch never loses data. */
export function RemoveButton({ name, onConfirm }) {
  const [armed, setArmed] = useState(false);
  return (
    <button
      type="button"
      className={`button${armed ? ' danger' : ''}`}
      aria-label={armed ? `Confirm removing ${name}` : `Remove ${name}`}
      onClick={() => (armed ? onConfirm() : setArmed(true))}
      onBlur={() => setArmed(false)}
    >
      {armed ? 'Confirm?' : 'Remove'}
    </button>
  );
}
