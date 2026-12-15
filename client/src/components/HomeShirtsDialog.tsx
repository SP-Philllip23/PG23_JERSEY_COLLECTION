import { Check } from 'lucide-react';
import { useState } from 'react';
import { api } from '../lib/api';
import type { Jersey } from '../lib/types';
import { JerseyImage } from './JerseyImage';
import { Modal } from './Modal';

/** Where each pick goes in the fan of shirts on the home page. */
export const HOME_SPOTS = ['Middle', 'Left', 'Right', 'Far left', 'Far right'];
const MAX = HOME_SPOTS.length;

/** Lets the site owner choose the (up to) five shirts shown at the top of the home page. */
export function HomeShirtsDialog({
  jerseys,
  chosen,
  onClose,
  onSaved,
}: {
  jerseys: Jersey[];
  chosen: number[];
  onClose: () => void;
  onSaved: (ids: number[]) => void;
}) {
  const [picks, setPicks] = useState(chosen);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Shirts with photos first: they look best up there.
  const list = [...jerseys].sort((a, b) => Number(b.photos.length > 0) - Number(a.photos.length > 0));

  const toggle = (id: number) =>
    setPicks((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < MAX ? [...p, id] : p));

  const save = async (ids: number[]) => {
    setSaving(true);
    setError(null);
    try {
      onSaved((await api.setHomeShirts(ids)).ids);
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  return (
    <Modal
      title="Home page shirts"
      subtitle="Pick up to 5. The first goes in the middle, then left, right, far left and far right. Phones show the first 3."
      onClose={onClose}
      locked={saving}
      wide
    >
      <div className="-mx-1 mt-5 grid max-h-[55vh] grid-cols-3 gap-3 overflow-y-auto px-1 py-1 sm:grid-cols-4">
        {list.map((j) => {
          const spot = picks.indexOf(j.id);
          const full = spot < 0 && picks.length >= MAX;
          return (
            <button
              key={j.id}
              type="button"
              aria-pressed={spot >= 0}
              disabled={full}
              onClick={() => toggle(j.id)}
              className={`group relative overflow-hidden rounded-xl border text-left transition disabled:cursor-not-allowed disabled:opacity-40 ${
                spot >= 0
                  ? 'border-pitch-500 ring-2 ring-pitch-500'
                  : 'border-fg/10 hover:border-fg/25'
              }`}
            >
              <div className="aspect-[4/5] bg-ink-950/50">
                <JerseyImage jersey={j} />
              </div>
              <div className="px-2 py-1.5">
                <div className="display truncate text-sm">{j.club}</div>
                <div className="truncate text-[11px] text-ink-400">
                  {j.season} · {j.kitType}
                </div>
              </div>
              {spot >= 0 && (
                <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-pitch-500 px-2 py-0.5 text-[11px] font-bold text-on-accent">
                  <Check size={11} strokeWidth={3} /> {spot + 1} · {HOME_SPOTS[spot]}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-xs text-ink-400">
        {picks.length === 0
          ? 'Nothing picked: your favourites and newest shirts are shown.'
          : picks.length < MAX
            ? `${MAX - picks.length} more spot${MAX - picks.length === 1 ? '' : 's'} filled with your favourites and newest shirts.`
            : 'All five spots picked. Click one to remove it.'}
      </p>
      {error && <p className="mt-3 rounded-xl bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          className="btn-ghost"
          disabled={saving || chosen.length === 0}
          onClick={() => save([])}
        >
          Go back to automatic
        </button>
        <div className="flex gap-2">
          <button type="button" className="btn-ghost" disabled={saving} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn-primary" disabled={saving} onClick={() => save(picks)}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
