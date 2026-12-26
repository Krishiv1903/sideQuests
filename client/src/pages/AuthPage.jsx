import { useState } from 'react';
import { useAuth } from '../auth.jsx';

export function AuthForm({ initialMode = 'login' }) {
  const { signIn } = useAuth();
  const [mode, setMode] = useState(initialMode);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isNew = mode === 'register';

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await signIn(mode, Object.fromEntries(new FormData(event.currentTarget)));
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="sheet space-y-4 p-5">
      <h2 className="text-xl">{isNew ? 'Create your account' : 'Log in'}</h2>
      {isNew && (
        <label className="field">
          Name
          <input className="input" name="name" autoComplete="name" maxLength={60} required />
        </label>
      )}
      <label className="field">
        Email
        <input className="input" name="email" type="email" autoComplete="email" required />
      </label>
      <label className="field">
        Password
        <input
          className="input"
          name="password"
          type="password"
          autoComplete={isNew ? 'new-password' : 'current-password'}
          minLength={isNew ? 8 : undefined}
          required
        />
        {isNew && <span className="mt-1 block font-normal text-muted">At least 8 characters.</span>}
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn-primary w-full" disabled={busy}>
        {busy ? 'Please wait…' : isNew ? 'Create account' : 'Log in'}
      </button>
      <button
        type="button"
        className="btn-text w-full"
        onClick={() => {
          setMode(isNew ? 'login' : 'register');
          setError('');
        }}
      >
        {isNew ? 'I already have an account' : 'Create a new account'}
      </button>
    </form>
  );
}

export default function AuthPage() {
  return (
    <div className="mx-auto grid max-w-4xl items-center gap-10 md:grid-cols-[1.2fr_1fr] md:pt-8">
      <div>
        <h1 className="text-4xl leading-[1.05] md:text-6xl">The places you keep saying you&rsquo;ll go.</h1>
        <p className="mt-5 max-w-md text-lg text-muted">
          Put them on a list, plan dates and costs with friends, and keep a memory card when the trip is done.
        </p>
      </div>
      <AuthForm />
    </div>
  );
}
