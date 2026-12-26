import { useState } from 'react';

export default function PlaceForm({ place, currency, submitLabel, onSubmit, onCancel }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = Object.fromEntries(new FormData(form));
    // When editing, send only what changed so a friend's edit isn't overwritten.
    if (place) {
      for (const [key, value] of Object.entries(fields)) {
        if (value === String(place[key] || '')) delete fields[key];
      }
    }
    setBusy(true);
    setError('');
    try {
      await onSubmit(fields);
      if (!place) {
        form.reset();
        form.elements.name.focus();
      }
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[2fr_1.3fr_1fr]">
      <label className="field">
        Place to visit
        <input className="input" name="name" defaultValue={place?.name} maxLength={80} required />
      </label>
      <label className="field">
        Travel date
        <input className="input" name="travelDate" type="date" defaultValue={place?.travelDate} />
      </label>
      <label className="field">
        Cost ({currency})
        <input
          className="input"
          name="estimatedCost"
          type="number"
          inputMode="decimal"
          min="0"
          max="1000000000"
          step="0.01"
          defaultValue={place?.estimatedCost || ''}
        />
      </label>
      {error && <p className="error sm:col-span-3" role="alert">{error}</p>}
      <div className="flex gap-2 sm:col-span-3">
        <button className="btn-primary" disabled={busy}>{submitLabel}</button>
        {onCancel && <button type="button" className="btn-plain" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
