import { useState } from 'react';
import { CURRENCIES } from '../format.js';

export default function ListForm({ list, submitLabel, onSubmit }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSubmit(Object.fromEntries(new FormData(event.currentTarget)));
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="field">
        List name
        <input className="input" name="name" defaultValue={list?.name} maxLength={80} placeholder="Himachal in March" required />
      </label>
      <label className="field">
        Description (optional)
        <input className="input" name="description" defaultValue={list?.description} maxLength={300} />
      </label>
      <label className="field">
        Currency for costs
        <select className="input" name="currency" defaultValue={list?.currency ?? 'INR'}>
          {Object.entries(CURRENCIES).map(([code, label]) => (
            <option key={code} value={code}>{label}</option>
          ))}
        </select>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn-primary w-full" disabled={busy}>{submitLabel}</button>
    </form>
  );
}
