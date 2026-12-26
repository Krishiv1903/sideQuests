import { useState } from 'react';
import Modal from './Modal.jsx';

export default function ShareDialog({ list, onClose, onRequest }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const link = list.inviteToken ? `${window.location.origin}/join/${list.inviteToken}` : '';

  async function run(path, options) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await onRequest(path, options);
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setMessage('Link copied.');
    } catch {
      setMessage('Select the link and copy it.');
    }
  }

  return (
    <Modal title="Share this list" onClose={onClose}>
      <div className="space-y-4">
        {list.isOwner && !link && (
          <>
            <p className="text-sm text-muted">Anyone who opens the link and logs in can join as an editor.</p>
            <button className="btn-primary w-full" disabled={busy} onClick={() => run('/invite', { method: 'POST' })}>
              Create invite link
            </button>
          </>
        )}
        {list.isOwner && link && (
          <>
            <label className="field">
              Invite link
              <input className="input text-sm" readOnly value={link} onFocus={(e) => e.target.select()} />
            </label>
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" onClick={copy}>Copy link</button>
              <a
                className="btn-plain"
                href={`https://wa.me/?text=${encodeURIComponent(`Plan "${list.name}" with me on sideQuests: ${link}`)}`}
                target="_blank"
                rel="noreferrer"
              >
                Send on WhatsApp
              </a>
            </div>
            <div className="flex flex-wrap gap-x-3">
              <button className="btn-text" disabled={busy} onClick={() => run('/invite', { method: 'POST', body: { reset: true } })}>
                Replace with a new link
              </button>
              <button className="btn-text" disabled={busy} onClick={() => run('/invite', { method: 'DELETE' })}>
                Turn off link
              </button>
            </div>
          </>
        )}
        {!list.isOwner && <p className="text-sm text-muted">Only {list.owner.name} can create or change the invite link.</p>}
        <p className="text-sm font-semibold" role="status">{message}</p>
        {error && <p className="error" role="alert">{error}</p>}

        <div>
          <h3 className="mb-1">People on this list</h3>
          <ul className="divide-y divide-line text-sm">
            <li className="flex min-h-11 items-center justify-between">
              <span>{list.owner.name}</span>
              <span className="text-muted">Owner</span>
            </li>
            {list.editors.map((editor) => (
              <li key={editor.id} className="flex min-h-11 items-center justify-between gap-2">
                <span className="min-w-0 break-words">{editor.name}</span>
                {list.isOwner ? (
                  <button
                    className="btn-text text-danger"
                    disabled={busy}
                    onClick={() =>
                      window.confirm(`Remove ${editor.name} from this list? Replace the invite link too if they should not rejoin.`) &&
                      run(`/editors/${editor.id}`, { method: 'DELETE' })
                    }
                  >
                    Remove
                  </button>
                ) : (
                  <span className="text-muted">Editor</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Modal>
  );
}
