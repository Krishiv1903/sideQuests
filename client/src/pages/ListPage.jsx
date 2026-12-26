import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import Modal from '../components/Modal.jsx';
import ListForm from '../components/ListForm.jsx';
import PlaceForm from '../components/PlaceForm.jsx';
import ShareDialog from '../components/ShareDialog.jsx';
import MemorySection from '../components/MemorySection.jsx';
import Stamp from '../components/Stamp.jsx';
import { STATUS_LABELS, day, money, totalCost } from '../format.js';

const ACTIVE = { pending: 'bg-ochre', 'in-progress': 'bg-river', completed: 'bg-pine' };

export default function ListPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [dialog, setDialog] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');
  const [justCompleted, setJustCompleted] = useState(false);
  const key = ['list', id];
  // Polling keeps everyone on a shared list up to date.
  const query = useQuery({ queryKey: key, queryFn: () => api(`/lists/${id}`), refetchInterval: 4000 });

  async function request(path, options) {
    // Stop an older poll from overwriting the result of this change.
    await queryClient.cancelQueries({ queryKey: key });
    const data = await api(`/lists/${id}${path}`, options);
    if (data?.list) queryClient.setQueryData(key, data);
    queryClient.invalidateQueries({ queryKey: ['lists'] });
    return data;
  }

  const act = (path, options) => {
    setError('');
    return request(path, options).catch((e) => {
      setError(e.message);
      queryClient.invalidateQueries({ queryKey: key });
    });
  };

  // Show a tick straight away; the server's answer (or a refetch) confirms it.
  async function toggle(placeId, visited) {
    await queryClient.cancelQueries({ queryKey: key });
    queryClient.setQueryData(key, (data) => ({
      list: { ...data.list, places: data.list.places.map((p) => (p.id === placeId ? { ...p, visited } : p)) },
    }));
    await act(`/places/${placeId}`, { method: 'PATCH', body: { visited } });
  }

  // A 404 means the list was deleted or access was removed.
  if (query.isError && (!query.data || query.error.status === 404)) {
    return (
      <div className="space-y-3">
        <p className="error">{query.error.message}</p>
        <Link to="/" className="btn-plain">Back to your lists</Link>
      </div>
    );
  }
  if (query.isPending) return <p className="text-muted">Loading list…</p>;

  const list = query.data.list;
  const visited = list.places.filter((p) => p.visited);
  const done = list.status === 'completed';

  function changeStatus(status) {
    if (status === list.status) return;
    setJustCompleted(status === 'completed');
    act('', { method: 'PATCH', body: { status } });
  }

  async function remove() {
    const message = list.isOwner
      ? `Delete "${list.name}" for everyone? This cannot be undone.`
      : `Leave "${list.name}"? You will need a new invite to come back.`;
    if (!window.confirm(message)) return;
    try {
      await api(list.isOwner ? `/lists/${id}` : `/lists/${id}/editors/${user.id}`, { method: 'DELETE' });
      await queryClient.invalidateQueries({ queryKey: ['lists'] });
      navigate('/');
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link to="/" className="text-sm font-semibold text-muted hover:underline">Back to your lists</Link>
        <div className="mt-3 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-3xl break-words md:text-4xl">{list.name}</h1>
            {list.description && <p className="mt-2 break-words text-muted">{list.description}</p>}
          </div>
          {done && <Stamp date={list.completedAt} animate={justCompleted} />}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button className="btn-primary" onClick={() => setDialog('share')}>Share</button>
          <button className="btn-plain" onClick={() => setDialog('edit')}>Edit list</button>
          <button className="btn-text text-danger" onClick={remove}>{list.isOwner ? 'Delete list' : 'Leave list'}</button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-sheet p-1" role="group" aria-label="List status">
        {Object.entries(STATUS_LABELS).map(([status, label]) => (
          <button
            key={status}
            className={`btn px-1 ${list.status === status ? `${ACTIVE[status]} text-white` : 'text-muted hover:bg-paper'}`}
            aria-pressed={list.status === status}
            onClick={() => changeStatus(status)}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p className="error" role="alert">{error}</p>}
      {query.isError && <p className="error">Could not refresh. Showing the last saved copy.</p>}

      {!done && visited.length > 0 && visited.length === list.places.length && (
        <div className="sheet flex flex-wrap items-center justify-between gap-3 border-pine p-4">
          <p className="font-semibold">Every place is visited. Is the trip done?</p>
          <button className="btn-primary" onClick={() => changeStatus('completed')}>Complete trip</button>
        </div>
      )}

      <section aria-labelledby="places-heading">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="places-heading" className="text-2xl">Places</h2>
          {list.places.length > 0 && (
            <p className="text-sm text-muted">
              {visited.length} of {list.places.length} visited. Estimated total{' '}
              <strong className="text-ink">{money(totalCost(list.places), list.currency)}</strong>
            </p>
          )}
        </div>

        <ul className="sheet divide-y divide-line">
          {!list.places.length && <li className="p-4 text-muted">Add your first place below.</li>}
          {list.places.map((place) => (
            <li key={place.id} className="p-3 sm:px-4">
              {editingId === place.id ? (
                <PlaceForm
                  place={place}
                  currency={list.currency}
                  submitLabel="Save place"
                  onCancel={() => setEditingId(null)}
                  onSubmit={async (fields) => {
                    await request(`/places/${place.id}`, { method: 'PATCH', body: fields });
                    setEditingId(null);
                  }}
                />
              ) : (
                <div className="flex flex-wrap items-center gap-x-3">
                  <label className="flex min-h-11 min-w-0 flex-1 basis-52 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      className="size-5 shrink-0 accent-pine"
                      checked={place.visited}
                      onChange={(e) => toggle(place.id, e.target.checked)}
                    />
                    <span className="min-w-0">
                      <span className={`block font-semibold break-words ${place.visited ? 'text-muted line-through' : ''}`}>{place.name}</span>
                      <span className="block text-sm text-muted">
                        {place.travelDate ? day(place.travelDate) : 'No date yet'}, {money(place.estimatedCost, list.currency)}
                      </span>
                    </span>
                  </label>
                  <div className="ml-auto flex">
                    <button className="btn-text" onClick={() => setEditingId(place.id)} aria-label={`Edit ${place.name}`}>Edit</button>
                    <button
                      className="btn-text"
                      aria-label={`Remove ${place.name}`}
                      onClick={() => window.confirm(`Remove "${place.name}"?`) && act(`/places/${place.id}`, { method: 'DELETE' })}
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="sheet p-4" aria-label="Add a place">
        <PlaceForm currency={list.currency} submitLabel="Add place" onSubmit={(fields) => request('/places', { method: 'POST', body: fields })} />
      </section>

      {done ? (
        <MemorySection list={list} onRequest={request} />
      ) : (
        <p className="text-sm text-muted">Mark the list completed to make its certificate or flash card.</p>
      )}

      {dialog === 'share' && <ShareDialog list={list} onClose={() => setDialog(null)} onRequest={request} />}
      {dialog === 'edit' && (
        <Modal title="Edit list" onClose={() => setDialog(null)}>
          <ListForm
            list={list}
            submitLabel="Save list"
            onSubmit={async (fields) => {
              await request('', { method: 'PATCH', body: fields });
              setDialog(null);
            }}
          />
        </Modal>
      )}
    </div>
  );
}
