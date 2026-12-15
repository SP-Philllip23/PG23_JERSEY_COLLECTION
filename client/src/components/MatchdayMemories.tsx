import { CalendarPlus, MapPin, Pencil, Trash2, Tv } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';
import { matchResult, memorySummary } from '../lib/memories';
import type { Jersey, Memory, MemoryInput } from '../lib/types';
import { FormError } from './AuthShell';
import { Modal } from './Modal';

const EMPTY: MemoryInput = {
  matchDate: '',
  opponent: '',
  competition: null,
  venue: null,
  scoreFor: null,
  scoreAgainst: null,
  attended: true,
  note: null,
};

/** The matches a shirt was at, as a timeline. Its owner can add, edit and remove them. */
export function MatchdayMemories({ jersey, mine }: { jersey: Jersey; mine: boolean }) {
  const [memories, setMemories] = useState<Memory[] | null>(null);
  const [editing, setEditing] = useState<Memory | 'new' | null>(null);

  useEffect(() => {
    api.listMemories(jersey.id).then(setMemories, () => setMemories([]));
  }, [jersey.id]);

  if (!memories || (!memories.length && !mine)) return null;

  const saved = (m: Memory) => {
    setMemories((list) =>
      [...(list ?? []).filter((x) => x.id !== m.id), m].sort(
        (a, b) => a.matchDate.localeCompare(b.matchDate) || a.id - b.id,
      ),
    );
    setEditing(null);
  };

  const remove = async (m: Memory) => {
    if (!confirm(`Remove the match against ${m.opponent}?`)) return;
    await api.deleteMemory(jersey.id, m.id);
    setMemories((list) => (list ?? []).filter((x) => x.id !== m.id));
  };

  const summary = memorySummary(memories);

  return (
    <section className="card mt-6 p-5" aria-labelledby="memories-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="memories-title" className="display text-2xl">
            Matchday memories
          </h2>
          <p className="mt-0.5 text-sm text-ink-400">
            {memories.length
              ? summary
              : 'Matches you wore this shirt to, or watched in it. Add the first one.'}
          </p>
        </div>
        {mine && (
          <button className="btn-ghost shrink-0 !px-3 !py-1.5" onClick={() => setEditing('new')}>
            <CalendarPlus size={15} /> Add a match
          </button>
        )}
      </div>

      {memories.length > 0 && (
        <ol className="relative mt-5 space-y-5 border-l border-fg/10 pl-5">
          {memories.map((m) => {
            const result = matchResult(m);
            return (
              <li key={m.id} className="relative">
                <span
                  className={`absolute -left-[1.6rem] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-ink-900 ${
                    m.attended ? 'bg-pitch-400' : 'bg-ink-400'
                  }`}
                  aria-hidden
                />
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <div className="text-xs font-medium uppercase tracking-wider text-ink-400">
                    {formatDate(m.matchDate)}
                    {m.competition && ` · ${m.competition}`}
                  </div>
                  {mine && (
                    <div className="flex gap-1">
                      <button
                        className="rounded-md p-1 text-ink-400 hover:bg-fg/[0.06] hover:text-ink-100"
                        onClick={() => setEditing(m)}
                        aria-label={`Edit the match against ${m.opponent}`}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        className="rounded-md p-1 text-ink-400 hover:bg-fg/[0.06] hover:text-red-400"
                        onClick={() => remove(m)}
                        aria-label={`Remove the match against ${m.opponent}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-ink-100">vs {m.opponent}</span>
                  {result && (
                    <span className="chip" title={result.word}>
                      {result.word} {m.scoreFor}–{m.scoreAgainst}
                    </span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-400">
                  <span className="inline-flex items-center gap-1">
                    {m.attended ? <MapPin size={12} /> : <Tv size={12} />}
                    {m.attended ? 'I was there' : 'Watched it'}
                  </span>
                  {m.venue && <span>{m.venue}</span>}
                </div>
                {m.note && <p className="mt-1.5 whitespace-pre-line text-sm text-ink-300">{m.note}</p>}
              </li>
            );
          })}
        </ol>
      )}

      {editing && (
        <MemoryDialog
          jerseyId={jersey.id}
          memory={editing === 'new' ? null : editing}
          onSaved={saved}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}

function MemoryDialog({
  jerseyId,
  memory,
  onSaved,
  onClose,
}: {
  jerseyId: number;
  memory: Memory | null;
  onSaved: (m: Memory) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<MemoryInput>(memory ?? EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof MemoryInput>(k: K, v: MemoryInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const score = (v: string) => (v === '' ? null : Math.max(0, Math.min(99, Math.trunc(Number(v)))));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      onSaved(
        memory
          ? await api.updateMemory(jerseyId, memory.id, form)
          : await api.createMemory(jerseyId, form),
      );
    } catch (err) {
      setError((err as Error).message.replace(/^\w+: /, ''));
      setBusy(false);
    }
  };

  return (
    <Modal
      title={memory ? 'Edit match' : 'Add a match'}
      subtitle="A game this shirt was at"
      onClose={onClose}
      locked={busy}
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError message={error} />
        <div className="grid grid-cols-2 gap-4">
          <label className="block">
            <span className="label">Date</span>
            <input
              type="date"
              className="field"
              value={form.matchDate}
              onChange={(e) => set('matchDate', e.target.value)}
              required
            />
          </label>
          <label className="block">
            <span className="label">Opponent</span>
            <input
              className="field"
              value={form.opponent}
              maxLength={80}
              onChange={(e) => set('opponent', e.target.value)}
              placeholder="Chelsea"
              required
            />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <label className="block">
            <span className="label">Competition</span>
            <input
              className="field"
              value={form.competition ?? ''}
              maxLength={80}
              onChange={(e) => set('competition', e.target.value || null)}
              placeholder="Champions League final"
            />
          </label>
          <label className="block">
            <span className="label">Ground</span>
            <input
              className="field"
              value={form.venue ?? ''}
              maxLength={80}
              onChange={(e) => set('venue', e.target.value || null)}
              placeholder="Luzhniki, Moscow"
            />
          </label>
        </div>
        <fieldset>
          <legend className="label">Score (optional)</legend>
          <div className="flex items-center gap-3">
            <input
              type="number"
              min={0}
              max={99}
              className="field !w-20 text-center"
              aria-label="Goals for the shirt’s team"
              value={form.scoreFor ?? ''}
              onChange={(e) => set('scoreFor', score(e.target.value))}
            />
            <span className="text-ink-400">–</span>
            <input
              type="number"
              min={0}
              max={99}
              className="field !w-20 text-center"
              aria-label="Goals for the opponent"
              value={form.scoreAgainst ?? ''}
              onChange={(e) => set('scoreAgainst', score(e.target.value))}
            />
            <span className="text-xs text-ink-400">Your team first</span>
          </div>
        </fieldset>
        <fieldset>
          <legend className="label">How did you see it?</legend>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                [true, 'At the ground', MapPin],
                [false, 'Watched it', Tv],
              ] as const
            ).map(([value, text, Icon]) => (
              <label
                key={text}
                className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border py-2.5 text-sm font-medium ${
                  form.attended === value
                    ? 'border-pitch-500/60 bg-pitch-500/10 text-ink-100'
                    : 'border-fg/10 text-ink-400'
                }`}
              >
                <input
                  type="radio"
                  name="attended"
                  className="sr-only"
                  checked={form.attended === value}
                  onChange={() => set('attended', value)}
                />
                <Icon size={15} /> {text}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block">
          <span className="label">What you remember</span>
          <textarea
            className="field min-h-24"
            value={form.note ?? ''}
            maxLength={1000}
            onChange={(e) => set('note', e.target.value || null)}
            placeholder="Who scored, who you went with, the atmosphere…"
          />
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn-primary" disabled={busy || !form.matchDate || !form.opponent.trim()}>
            {busy ? 'Saving…' : memory ? 'Save match' : 'Add match'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
