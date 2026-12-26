import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../api.js';
import Modal from '../components/Modal.jsx';
import ListForm from '../components/ListForm.jsx';
import { STATUS_LABELS, money, totalCost } from '../format.js';

const DOT = { pending: 'bg-ochre', 'in-progress': 'bg-river', completed: 'bg-pine' };
const EMPTY = {
  pending: 'Trips you have not started yet.',
  'in-progress': 'Tick a place as visited and its list moves here.',
  completed: 'Finished trips and their memory cards.',
};

function ListCard({ list }) {
  const visited = list.places.filter((p) => p.visited).length;
  const total = list.places.length;
  return (
    <li>
      <Link to={`/lists/${list.id}`} className="sheet block p-4 hover:border-muted">
        <h3 className="text-lg leading-snug break-words">{list.name}</h3>
        <p className="mt-1 text-sm text-muted">
          {total ? `${visited} of ${total} visited` : 'No places yet'}
          {total > 0 && <span className="block">{money(totalCost(list.places), list.currency)} estimated</span>}
          {list.editors.length > 0 && (
            <span className="block">{list.isOwner ? `Shared with ${list.editors.length}` : `Shared by ${list.owner.name}`}</span>
          )}
        </p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-paper" aria-hidden="true">
          <div className={`h-full ${DOT[list.status]}`} style={{ width: total ? `${(visited / total) * 100}%` : 0 }} />
        </div>
      </Link>
    </li>
  );
}

export default function HomePage() {
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ['lists'], queryFn: () => api('/lists'), refetchInterval: 10000 });

  async function create(fields) {
    const { list } = await api('/lists', { method: 'POST', body: fields });
    queryClient.invalidateQueries({ queryKey: ['lists'] });
    navigate(`/lists/${list.id}`);
  }

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl md:text-4xl">Your lists</h1>
        <button className="btn-primary" onClick={() => setCreating(true)}>New list</button>
      </div>

      {query.isPending && <p className="text-muted">Loading your lists…</p>}
      {query.isError && !query.data && <p className="error">{query.error.message}</p>}
      {query.data && (
        <div className="grid gap-8 md:grid-cols-3 md:gap-5">
          {Object.entries(STATUS_LABELS).map(([status, label]) => {
            const lists = query.data.lists.filter((l) => l.status === status);
            return (
              <section key={status} aria-label={label}>
                <h2 className="mb-3 flex items-center gap-2 border-b border-line pb-2 text-lg">
                  <span className={`size-2.5 rounded-full ${DOT[status]}`} />
                  {label}
                  <span className="ml-auto text-sm font-medium text-muted">{lists.length}</span>
                </h2>
                {lists.length ? (
                  <ul className="space-y-3">{lists.map((l) => <ListCard key={l.id} list={l} />)}</ul>
                ) : (
                  <p className="text-sm text-muted">{EMPTY[status]}</p>
                )}
              </section>
            );
          })}
        </div>
      )}

      {creating && (
        <Modal title="New list" onClose={() => setCreating(false)}>
          <ListForm submitLabel="Create list" onSubmit={create} />
        </Modal>
      )}
    </>
  );
}
