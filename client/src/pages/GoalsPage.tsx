import { Bookmark, Check, Flag, Pencil, Plus, Target, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router';
import { FormError } from '../components/AuthShell';
import { Modal } from '../components/Modal';
import { EmptyState, ErrorState } from '../components/States';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { seasonYear } from '../lib/format';
import { goalProgress, seasonLabel, type GoalSlot } from '../lib/goals';
import { useJerseys } from '../lib/useJerseys';
import { KIT_TYPES, type Goal, type GoalInput, type Jersey, type Wish } from '../lib/types';

const THIS_YEAR = new Date().getFullYear();

/** Goals: pick a club, kit and range of seasons, and see which shirts are still missing. */
export function GoalsPage() {
  const { user, ready } = useAuth();
  const location = useLocation();
  const { jerseys, loading, error: jerseyError } = useJerseys('mine');
  const [goals, setGoals] = useState<Goal[] | null>(null);
  const [wishes, setWishes] = useState<Wish[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ goal: Goal | null; start: GoalInput } | null>(null);

  useEffect(() => {
    if (!user) return;
    api.listGoals().then(setGoals, (e: Error) => setError(e.message));
    api.listWishes().then(setWishes, () => setWishes([]));
  }, [user]);

  const suggestions = useMemo(() => suggestGoals(jerseys), [jerseys]);

  if (ready && !user) {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  }
  if (error || jerseyError) return <ErrorState message={(error ?? jerseyError)!} />;

  const saved = (goal: Goal) => {
    setGoals((prev) => {
      const list = prev ?? [];
      return list.some((g) => g.id === goal.id) ? list.map((g) => (g.id === goal.id ? goal : g)) : [...list, goal];
    });
    setEditing(null);
  };

  const remove = async (goal: Goal) => {
    if (!confirm(`Delete the goal “${goal.title}”? Your shirts and wishlist stay as they are.`)) return;
    await api.deleteGoal(goal.id);
    setGoals((list) => (list ?? []).filter((g) => g.id !== goal.id));
  };

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-pitch-400">Transfer targets</p>
          <h1 className="display mt-2 text-5xl leading-[0.95] sm:text-6xl">Collection Goals</h1>
          <p className="mt-3 max-w-xl text-ink-300">
            Pick a club, a kit and a run of seasons. See how close you are, and what’s still missing.
          </p>
        </div>
        {goals && goals.length > 0 && (
          <button className="btn-primary shrink-0" onClick={() => setEditing({ goal: null, start: blankGoal(suggestions) })}>
            <Plus size={16} /> New goal
          </button>
        )}
      </section>

      {!goals || loading ? (
        <div className="space-y-4">
          <div className="card h-56 animate-pulse" />
          <div className="card h-56 animate-pulse" />
        </div>
      ) : goals.length === 0 ? (
        <EmptyState
          title="No goals yet"
          text="Set your first target, like every home shirt of your club since 2000."
          action={
            <div className="flex flex-col items-center gap-3">
              <button className="btn-primary" onClick={() => setEditing({ goal: null, start: blankGoal(suggestions) })}>
                <Plus size={16} /> Create a goal
              </button>
              {suggestions.slice(0, 2).map((s) => (
                <button
                  key={s.club + s.kitType}
                  className="text-sm font-semibold text-pitch-300 hover:underline"
                  onClick={() => setEditing({ goal: null, start: s })}
                >
                  Try: {s.club} {s.kitType?.toLowerCase()} shirts {seasonLabel(s.fromYear, s.seasonStyle)}–
                  {seasonLabel(s.toYear, s.seasonStyle)}
                </button>
              ))}
            </div>
          }
        />
      ) : (
        <div className="space-y-6">
          {goals.map((g) => (
            <GoalCard
              key={g.id}
              goal={g}
              jerseys={jerseys}
              wishes={wishes}
              onWished={(w) => setWishes((list) => [w, ...list])}
              onEdit={() => setEditing({ goal: g, start: g })}
              onDelete={() => remove(g)}
            />
          ))}
        </div>
      )}

      {editing && (
        <GoalDialog
          goal={editing.goal}
          start={editing.start}
          clubs={[...new Set(jerseys.map((j) => j.club))].sort()}
          onSaved={saved}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

/** Ideas for a first goal, from the clubs the member already collects most. */
function suggestGoals(jerseys: Jersey[]): GoalInput[] {
  const counts = new Map<string, Jersey[]>();
  for (const j of jerseys) if (!j.isSample) counts.set(j.club, [...(counts.get(j.club) ?? []), j]);
  return [...counts.entries()]
    .sort((a, b) => b[1].length - a[1].length)
    .slice(0, 3)
    .map(([club, list]) => {
      const years = list.map((j) => seasonYear(j.season)).filter(Boolean);
      const singleYears = list.every((j) => !j.season.includes('/'));
      return {
        title: '',
        club,
        kitType: 'Home',
        fromYear: Math.max(1900, Math.min(...years, THIS_YEAR - 10)),
        toYear: Math.min(THIS_YEAR, Math.max(...years, THIS_YEAR - 1)),
        seasonStyle: singleYears ? 'year' : 'club',
      };
    });
}

const blankGoal = (s: GoalInput[]): GoalInput =>
  s[0] ?? { title: '', club: '', kitType: 'Home', fromYear: THIS_YEAR - 10, toYear: THIS_YEAR - 1, seasonStyle: 'club' };

function GoalCard({
  goal,
  jerseys,
  wishes,
  onWished,
  onEdit,
  onDelete,
}: {
  goal: Goal;
  jerseys: Jersey[];
  wishes: Wish[];
  onWished: (w: Wish) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const p = goalProgress(goal, jerseys, wishes);
  const [missingOnly, setMissingOnly] = useState(false);
  const done = p.have === p.total;
  const shown = missingOnly ? p.missing : p.slots;
  const range = `${seasonLabel(goal.fromYear, goal.seasonStyle)} – ${seasonLabel(goal.toYear, goal.seasonStyle)}`;

  return (
    <section className="card p-6 sm:p-7" aria-label={goal.title}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="display flex items-center gap-2 text-3xl">
            {done ? <Flag size={22} className="text-gold-400" aria-hidden /> : <Target size={22} className="text-pitch-400" aria-hidden />}
            <span className="truncate">{goal.title}</span>
          </h2>
          <p className="mt-1 text-sm text-ink-400">
            {goal.club} · {goal.kitType ?? 'Any kit'} · {range}
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button className="btn-ghost !px-3 !py-1.5" onClick={onEdit} aria-label={`Edit ${goal.title}`}>
            <Pencil size={14} /> Edit
          </button>
          <button className="btn-ghost !px-3 !py-1.5" onClick={onDelete} aria-label={`Delete ${goal.title}`}>
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <div className="mt-5">
        <div className="flex items-baseline justify-between gap-3">
          <div className="text-ink-100">
            <span className="text-4xl font-semibold">{p.have}</span>
            <span className="text-lg text-ink-400"> of {p.total} seasons</span>
          </div>
          <div className="text-sm font-medium text-ink-300">
            {done ? 'Complete!' : `${p.percent}% · ${p.missing.length} to go`}
          </div>
        </div>
        <div
          className="mt-2 h-2.5 overflow-hidden rounded-full bg-fg/[0.08]"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={p.total}
          aria-valuenow={p.have}
          aria-label={`${p.have} of ${p.total} seasons collected`}
        >
          <div className="h-full rounded-full bg-chart transition-all" style={{ width: `${p.percent}%` }} />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <Legend />
        {!done && (
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-300">
            <input
              type="checkbox"
              className="h-4 w-4 accent-pitch-500"
              checked={missingOnly}
              onChange={(e) => setMissingOnly(e.target.checked)}
            />
            Missing only
          </label>
        )}
      </div>

      <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
        {shown.map((slot) => (
          <SeasonTile key={slot.year} goal={goal} slot={slot} jerseys={jerseys} onWished={onWished} />
        ))}
      </ul>
    </section>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap gap-4 text-xs text-ink-400">
      <span className="inline-flex items-center gap-1.5">
        <Check size={13} className="text-pitch-400" /> In your collection
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Bookmark size={13} className="text-gold-400" /> On your wishlist
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Plus size={13} /> Missing
      </span>
    </div>
  );
}

function SeasonTile({
  goal,
  slot,
  jerseys,
  onWished,
}: {
  goal: Goal;
  slot: GoalSlot;
  jerseys: Jersey[];
  onWished: (w: Wish) => void;
}) {
  const [busy, setBusy] = useState(false);
  const owned = slot.owned[0];
  const base = 'flex h-full min-h-[4.25rem] flex-col justify-between rounded-xl border px-3 py-2 text-left text-sm';

  if (owned) {
    return (
      <li>
        <Link
          to={`/jerseys/${owned.id}`}
          className={`${base} border-pitch-500/30 bg-pitch-500/10 hover:border-pitch-400/60`}
          title={`${owned.club} ${owned.season} ${owned.kitType}`}
        >
          <span className="font-semibold text-ink-100">{slot.label}</span>
          <span className="flex items-center gap-1 text-xs text-pitch-300">
            <Check size={12} /> Got it{slot.owned.length > 1 ? ` ×${slot.owned.length}` : ''}
          </span>
        </Link>
      </li>
    );
  }
  if (slot.wish) {
    return (
      <li>
        <Link to="/wishlist" className={`${base} border-dashed border-gold-400/40 hover:border-gold-400/70`}>
          <span className="font-semibold text-ink-100">{slot.label}</span>
          <span className="flex items-center gap-1 text-xs text-gold-400">
            <Bookmark size={12} /> Wishlist
          </span>
        </Link>
      </li>
    );
  }

  const wish = async () => {
    setBusy(true);
    try {
      // Use the club's colours from a shirt already in the collection, if there is one.
      const sample = jerseys.find((j) => j.club.trim().toLowerCase() === goal.club.trim().toLowerCase());
      onWished(
        await api.createWish({
          club: goal.club,
          season: slot.label,
          kitType: goal.kitType ?? 'Home',
          playerName: null,
          playerNumber: null,
          version: 'Replica',
          size: null,
          priority: 'Want',
          budget: null,
          link: null,
          notes: `For the goal “${goal.title}”`,
          primaryColor: sample?.primaryColor ?? '#da291c',
          secondaryColor: sample?.secondaryColor ?? '#ffffff',
        }),
      );
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li>
      <button
        type="button"
        onClick={wish}
        disabled={busy}
        className={`${base} w-full border-dashed border-fg/15 hover:border-fg/30 hover:bg-fg/[0.03]`}
        aria-label={`Add ${goal.club} ${slot.label} to your wishlist`}
      >
        <span className="font-semibold text-ink-300">{slot.label}</span>
        <span className="flex items-center gap-1 text-xs text-ink-400">
          <Plus size={12} />
          {busy ? 'Adding…' : (
            <>
              <span className="sm:hidden">Want it</span>
              <span className="hidden sm:inline">Add to wishlist</span>
            </>
          )}
        </span>
      </button>
    </li>
  );
}

function GoalDialog({
  goal,
  start,
  clubs,
  onSaved,
  onClose,
}: {
  goal: Goal | null;
  start: GoalInput;
  clubs: string[];
  onSaved: (g: Goal) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<GoalInput>(start);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof GoalInput>(k: K, v: GoalInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const count = form.toYear >= form.fromYear ? form.toYear - form.fromYear + 1 : 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = { ...form, club: form.club.trim(), title: form.title.trim() };
      onSaved(goal ? await api.updateGoal(goal.id, data) : await api.createGoal(data));
    } catch (err) {
      setError((err as Error).message.replace(/^\w+: /, ''));
      setBusy(false);
    }
  };

  return (
    <Modal title={goal ? 'Edit goal' : 'New goal'} subtitle="Which shirts do you want to complete?" onClose={onClose} locked={busy}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError message={error} />
        <label className="block">
          <span className="label">Club or team</span>
          <input
            className="field"
            list="goal-clubs"
            value={form.club}
            onChange={(e) => set('club', e.target.value)}
            placeholder="Manchester United"
            required
            autoFocus
          />
          <datalist id="goal-clubs">
            {clubs.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="label">Kit</span>
            <select
              className="field"
              value={form.kitType ?? ''}
              onChange={(e) => set('kitType', e.target.value || null)}
            >
              <option value="">Any kit</option>
              {KIT_TYPES.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend className="label">Seasons are written as</legend>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['club', '2007/08'],
                  ['year', '2016'],
                ] as const
              ).map(([style, example]) => (
                <label
                  key={style}
                  className={`flex cursor-pointer items-center justify-center rounded-xl border py-2.5 text-sm font-medium ${
                    form.seasonStyle === style ? 'border-pitch-500/60 bg-pitch-500/10 text-ink-100' : 'border-fg/10 text-ink-400'
                  }`}
                >
                  <input
                    type="radio"
                    name="style"
                    className="sr-only"
                    checked={form.seasonStyle === style}
                    onChange={() => set('seasonStyle', style)}
                  />
                  {example}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <label className="block">
            <span className="label">First season starts</span>
            <input
              type="number"
              className="field"
              min={1860}
              max={2100}
              value={form.fromYear}
              onChange={(e) => set('fromYear', Number(e.target.value))}
            />
          </label>
          <label className="block">
            <span className="label">Last season starts</span>
            <input
              type="number"
              className="field"
              min={1860}
              max={2100}
              value={form.toYear}
              onChange={(e) => set('toYear', Number(e.target.value))}
            />
          </label>
        </div>
        <p className="text-sm text-ink-400">
          {count > 0
            ? `${count} season${count === 1 ? '' : 's'}: ${seasonLabel(form.fromYear, form.seasonStyle)} to ${seasonLabel(form.toYear, form.seasonStyle)}`
            : 'The last season has to come after the first.'}
        </p>
        <label className="block">
          <span className="label">Name (optional)</span>
          <input
            className="field"
            value={form.title}
            maxLength={80}
            onChange={(e) => set('title', e.target.value)}
            placeholder={`${form.club || 'Club'}${form.kitType ? ` ${form.kitType.toLowerCase()}` : ''} shirts`}
          />
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="btn-primary" disabled={busy || !form.club.trim() || count === 0}>
            {busy ? 'Saving…' : goal ? 'Save goal' : 'Create goal'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
