import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { AuthForm } from './AuthPage.jsx';

export default function JoinPage() {
  const { token } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const invite = useQuery({ queryKey: ['invite', token], queryFn: () => api(`/invites/${token}`) });

  async function join() {
    setBusy(true);
    try {
      const { listId } = await api(`/invites/${token}/accept`, { method: 'POST' });
      await queryClient.invalidateQueries({ queryKey: ['lists'] });
      navigate(`/lists/${listId}`, { replace: true });
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  if (invite.isPending) return <p className="text-muted">Opening invite…</p>;
  if (invite.isError) return <p className="error">{invite.error.message}</p>;

  const { listName, ownerName, placeCount } = invite.data;
  return (
    <div className="mx-auto max-w-sm space-y-5">
      <div>
        <h1 className="text-3xl break-words">{listName}</h1>
        <p className="mt-2 text-muted">
          {ownerName} invited you to plan this list together. It has {placeCount} {placeCount === 1 ? 'place' : 'places'}.
        </p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      {user ? (
        <button className="btn-primary w-full" onClick={join} disabled={busy}>Join as editor</button>
      ) : (
        <>
          <p className="text-sm font-semibold">Log in or create an account to join.</p>
          <AuthForm initialMode="register" />
        </>
      )}
    </div>
  );
}
