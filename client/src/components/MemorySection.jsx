import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api.js';
import { compressImage, drawMemory } from '../memoryCard.js';

const STYLES = { flashcard: 'Flash card', certificate: 'Certificate' };

export default function MemorySection({ list, onRequest }) {
  const [style, setStyle] = useState('flashcard');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const canvasRef = useRef(null);

  const photoQuery = useQuery({
    queryKey: ['photo', list.id, list.photoUpdatedAt],
    queryFn: async () => createImageBitmap(await api(`/lists/${list.id}/photo`, { asBlob: true })),
    enabled: Boolean(list.photoUpdatedAt),
    staleTime: Infinity,
  });
  const photo = list.photoUpdatedAt ? photoQuery.data : null;
  const waitingForPhoto = Boolean(list.photoUpdatedAt) && photoQuery.isPending;

  // Redraw only when something printed on the card changes.
  const signature = JSON.stringify([list.name, list.completedAt, list.owner, list.editors, list.places]);

  useEffect(() => {
    if (waitingForPhoto) return;
    let cancelled = false;
    setReady(false);
    const draft = document.createElement('canvas');
    drawMemory(draft, { list, style, photo }).then(() => {
      if (cancelled || !canvasRef.current) return;
      const canvas = canvasRef.current;
      canvas.width = draft.width;
      canvas.height = draft.height;
      canvas.getContext('2d').drawImage(draft, 0, 0);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [signature, style, photo, waitingForPhoto]); // eslint-disable-line react-hooks/exhaustive-deps

  async function upload(event) {
    const input = event.target;
    const file = input.files[0];
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      await onRequest('/photo', { method: 'PUT', file: await compressImage(file) });
    } catch (e) {
      setError(e.message);
    }
    input.value = '';
    setBusy(false);
  }

  function download() {
    canvasRef.current.toBlob((blob) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const slug = list.name.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'trip';
      link.href = url;
      link.download = `${slug}-${style}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  }

  return (
    <section className="sheet p-4 sm:p-6" aria-labelledby="memory-heading">
      <h2 id="memory-heading" className="text-2xl">Your trip memory</h2>
      <p className="mt-1 text-sm text-muted">
        {list.photoUpdatedAt ? 'Pick a style and download it.' : 'Add one photo from the trip, then pick a style and download it.'}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <label className="btn-plain cursor-pointer focus-within:outline-2 focus-within:outline-pine">
          {busy ? 'Uploading…' : list.photoUpdatedAt ? 'Change photo' : 'Upload photo'}
          <input type="file" accept="image/*" className="sr-only" onChange={upload} disabled={busy} />
        </label>
        <div className="flex gap-1 rounded-lg bg-paper p-1" role="group" aria-label="Card style">
          {Object.entries(STYLES).map(([key, label]) => (
            <button key={key} className={`btn min-h-9 ${style === key ? 'bg-ink text-white' : ''}`} aria-pressed={style === key} onClick={() => setStyle(key)}>
              {label}
            </button>
          ))}
        </div>
        <button className="btn-primary" disabled={!ready || waitingForPhoto} onClick={download}>Download PNG</button>
      </div>
      {(error || photoQuery.isError) && <p className="error mt-3" role="alert">{error || photoQuery.error.message}</p>}
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`${STYLES[style]} for ${list.name}`}
        className={`mx-auto mt-5 h-auto w-full border border-line ${style === 'flashcard' ? 'max-w-sm' : 'max-w-2xl'}`}
      />
    </section>
  );
}
