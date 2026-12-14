import {
  ExternalLink,
  Heart,
  PackageCheck,
  Pencil,
  Plus,
  Search,
  Target,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { FormError } from '../components/AuthShell';
import { DuplicateWarning } from '../components/DuplicateWarning';
import { JerseyArt } from '../components/JerseyArt';
import { Modal } from '../components/Modal';
import { EmptyState, ErrorState } from '../components/States';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { findSameShirt, formatMoney } from '../lib/format';
import { useJerseys } from '../lib/useJerseys';
import {
  KIT_TYPES,
  PRIORITIES,
  SIZES,
  VERSIONS,
  type Jersey,
  type Priority,
  type Wish,
  type WishInput,
} from '../lib/types';

const PRIORITY_STYLE: Record<Priority, string> = {
  'Must have': 'border-red-500/30 bg-red-500/10 text-red-300',
  Want: 'border-gold-400/30 bg-gold-400/10 text-gold-400',
  'Nice to have': 'border-fg/10 bg-fg/[0.04] text-ink-300',
};
const PRIORITY_RANK: Record<Priority, number> = { 'Must have': 0, Want: 1, 'Nice to have': 2 };

const SORTS = {
  priority: {
    label: 'Priority',
    fn: (a: Wish, b: Wish) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || b.id - a.id,
  },
  newest: { label: 'Recently added', fn: (a: Wish, b: Wish) => b.id - a.id },
  budget: {
    label: 'Budget (high–low)',
    fn: (a: Wish, b: Wish) => (b.budget ?? -1) - (a.budget ?? -1),
  },
  club: { label: 'Club (A–Z)', fn: (a: Wish, b: Wish) => a.club.localeCompare(b.club) },
} as const;
type SortKey = keyof typeof SORTS;

const EMPTY: WishInput = {
  club: '',
  season: '',
  kitType: 'Home',
  playerName: '',
  playerNumber: '',
  version: 'Replica',
  size: '',
  priority: 'Want',
  budget: null,
  link: '',
  notes: '',
  primaryColor: '#da291c',
  secondaryColor: '#ffffff',
};

function Stat({ icon, value, label }: { icon: ReactNode; value: ReactNode; label: string }) {
  return (
    <div className="card flex items-center gap-3 px-5 py-4">
      <span className="text-pitch-400">{icon}</span>
      <div>
        <div className="display text-3xl leading-none">{value}</div>
        <div className="mt-1 text-xs font-medium uppercase tracking-wider text-ink-400">
          {label}
        </div>
      </div>
    </div>
  );
}

export function WishlistPage() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="card h-96 animate-pulse" />;
  if (!user) return <Navigate to="/login?next=/wishlist" replace />;
  return <Wishlist />;
}

function Wishlist() {
  const navigate = useNavigate();
  const [wishes, setWishes] = useState<Wish[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Priority | null>(null);
  const [sort, setSort] = useState<SortKey>('priority');
  const [query, setQuery] = useState('');
  const { jerseys: owned } = useJerseys('mine');
  // null = closed, 'new' = adding, a wish = editing it
  const [editing, setEditing] = useState<Wish | 'new' | null>(null);

  const load = useCallback(() => {
    api
      .listWishes()
      .then((w) => {
        setWishes(w);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  // Every word typed must appear somewhere in the wish, so "united 7 2008" narrows quickly.
  const words = useMemo(() => query.toLowerCase().split(/\s+/).filter(Boolean), [query]);
  const matches = useCallback(
    (w: Wish) => {
      if (!words.length) return true;
      const haystack = [
        w.club,
        w.season,
        w.kitType,
        w.playerName,
        w.playerNumber,
        w.version,
        w.size,
        w.priority,
        w.notes,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return words.every((word) => haystack.includes(word));
    },
    [words],
  );

  const shown = useMemo(
    () =>
      (wishes ?? [])
        .filter((w) => (!filter || w.priority === filter) && matches(w))
        .sort(SORTS[sort].fn),
    [wishes, filter, sort, matches],
  );

  const list = wishes ?? [];
  const budget = list.reduce((sum, w) => sum + (w.budget ?? 0), 0);

  const remove = async (w: Wish) => {
    if (!confirm(`Remove ${w.club}${w.season ? ` ${w.season}` : ''} from your wishlist?`)) return;
    try {
      await api.deleteWish(w.id);
      setWishes((ws) => ws?.filter((x) => x.id !== w.id) ?? null);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div className="space-y-8">
      <section className="grid items-end gap-6 lg:grid-cols-[1fr_auto]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-pitch-400">
            The transfer list
          </p>
          <h1 className="display mt-2 text-5xl leading-[0.95] sm:text-6xl">My Wishlist</h1>
          <p className="mt-3 max-w-xl text-ink-300">
            The shirts you’re still hunting for. Only you can see this list. When you find one, mark
            it as got and it moves into your collection.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <Stat icon={<Heart size={20} />} value={list.length} label="Wishes" />
          <Stat
            icon={<Target size={20} />}
            value={list.filter((w) => w.priority === 'Must have').length}
            label="Must have"
          />
          <Stat icon={<Wallet size={20} />} value={formatMoney(budget) ?? '0'} label="Budget" />
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="relative flex-1">
            <Search
              size={17}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setQuery('')}
              placeholder="Search club, player, season, notes…"
              className="field !py-3 !pl-10"
              aria-label="Search your wishlist"
            />
          </label>
          <div className="flex gap-2">
            <select
              className="field !w-auto !py-3"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              aria-label="Sort"
            >
              {Object.entries(SORTS).map(([k, s]) => (
                <option key={k} value={k}>
                  Sort: {s.label}
                </option>
              ))}
            </select>
            <button className="btn-primary shrink-0 !py-3" onClick={() => setEditing('new')}>
              <Plus size={16} /> Add wish
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by priority">
            {[null, ...PRIORITIES].map((p) => {
              const active = filter === p;
              const count = list.filter((w) => (!p || w.priority === p) && matches(w)).length;
              return (
                <button
                  key={p ?? 'all'}
                  className={`chip !px-3.5 !py-1.5 !text-sm transition ${
                    active
                      ? '!border-pitch-500/50 !bg-pitch-500/15 !text-pitch-300'
                      : 'hover:text-ink-100'
                  }`}
                  onClick={() => setFilter(p)}
                  aria-pressed={active}
                >
                  {p ?? 'All'} <span className="text-ink-400">{count}</span>
                </button>
              );
            })}
          </div>
          {(query || filter) && wishes && (
            <div className="flex items-center gap-3 text-sm text-ink-400 sm:ml-auto">
              Showing {shown.length} of {list.length}
              <button
                className="inline-flex items-center gap-1 text-pitch-400 hover:text-pitch-300"
                onClick={() => {
                  setQuery('');
                  setFilter(null);
                }}
              >
                <X size={14} /> Clear
              </button>
            </div>
          )}
        </div>
      </section>

      {error && !wishes ? (
        <ErrorState
          message={error}
          action={
            <button className="btn-ghost" onClick={load}>
              Try again
            </button>
          }
        />
      ) : !wishes ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="card h-64 animate-pulse" />
          ))}
        </div>
      ) : wishes.length === 0 ? (
        <EmptyState
          title="Your wishlist is empty"
          text="Add the shirts you dream of owning, from a classic retro kit to this season’s home shirt."
          action={
            <button className="btn-primary" onClick={() => setEditing('new')}>
              <Plus size={16} /> Add your first wish
            </button>
          }
        />
      ) : shown.length === 0 ? (
        <EmptyState
          title="No matches"
          text={
            query
              ? `No wishes match “${query.trim()}”${filter ? ` in “${filter}”` : ''}.`
              : `No wishes marked “${filter}”.`
          }
          action={
            <button
              className="btn-ghost"
              onClick={() => {
                setQuery('');
                setFilter(null);
              }}
            >
              Clear search
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((w, i) => (
            <WishCard
              key={w.id}
              wish={w}
              index={i}
              onEdit={() => setEditing(w)}
              onDelete={() => remove(w)}
              onGot={() => navigate(`/jerseys/new?wish=${w.id}`)}
            />
          ))}
        </div>
      )}

      {editing && (
        <WishDialog
          wish={editing === 'new' ? null : editing}
          wishes={list}
          owned={owned}
          onClose={() => setEditing(null)}
          onSaved={(saved) => {
            setWishes((ws) => [saved, ...(ws ?? []).filter((x) => x.id !== saved.id)]);
            setEditing(null);
          }}
        />
      )}
    </div>
  );
}

function WishCard({
  wish: w,
  index,
  onEdit,
  onDelete,
  onGot,
}: {
  wish: Wish;
  index: number;
  onEdit: () => void;
  onDelete: () => void;
  onGot: () => void;
}) {
  const player = w.playerName
    ? `${w.playerName}${w.playerNumber ? ` #${w.playerNumber}` : ''}`
    : w.playerNumber
      ? `#${w.playerNumber}`
      : null;
  return (
    <article
      className="card animate-rise flex flex-col overflow-hidden"
      style={{ animationDelay: `${Math.min(index, 12) * 30}ms` }}
    >
      <div
        className="relative flex h-40 items-center justify-center"
        style={{
          background: `radial-gradient(circle at 50% 40%, ${w.primaryColor}33, transparent 70%)`,
        }}
      >
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{ background: `linear-gradient(90deg, ${w.primaryColor}, ${w.secondaryColor})` }}
        />
        <JerseyArt
          primary={w.primaryColor}
          secondary={w.secondaryColor}
          name={w.playerName}
          number={w.playerNumber}
          className="h-36 w-36"
        />
        <span className={`chip absolute left-3 top-3 ${PRIORITY_STYLE[w.priority]}`}>
          {w.priority}
        </span>
        {w.budget != null && (
          <span className="chip absolute right-3 top-3 border-fg/10 bg-ink-950/70 text-ink-100 backdrop-blur">
            Budget {formatMoney(w.budget)}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="display truncate text-xl leading-tight">{w.club}</h3>
          {w.season && (
            <span className="shrink-0 text-sm font-semibold text-pitch-400">{w.season}</span>
          )}
        </div>
        <p className="mt-0.5 truncate text-sm text-ink-400">
          {[w.kitType, player].filter(Boolean).join(' · ')}
        </p>
        <p className="mt-2 flex flex-wrap gap-x-2 text-xs text-ink-400">
          <span>{w.version}</span>
          {w.size && (
            <>
              <span aria-hidden="true">·</span>
              <span>Size {w.size}</span>
            </>
          )}
        </p>
        {w.notes && <p className="mt-3 line-clamp-2 text-sm text-ink-300">{w.notes}</p>}

        <div className="mt-auto flex items-center gap-1.5 pt-4">
          <button
            className="btn-primary !px-3 !py-2"
            onClick={onGot}
            title="Add it to your collection"
          >
            <PackageCheck size={15} /> Got it!
          </button>
          {w.link && (
            <a
              href={w.link}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost !px-3 !py-2"
              title="Open the shop page"
            >
              <ExternalLink size={15} /> Shop
            </a>
          )}
          <button
            className="ml-auto rounded-lg p-2 text-ink-400 hover:bg-fg/[0.06] hover:text-ink-100"
            onClick={onEdit}
            aria-label={`Edit ${w.club}`}
            title="Edit"
          >
            <Pencil size={15} />
          </button>
          <button
            className="rounded-lg p-2 text-ink-400 hover:bg-red-500/10 hover:text-red-300"
            onClick={onDelete}
            aria-label={`Remove ${w.club}`}
            title="Remove"
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    </article>
  );
}

function WishDialog({
  wish,
  wishes,
  owned,
  onClose,
  onSaved,
}: {
  wish: Wish | null;
  /** The rest of the wishlist and the collection, to warn about duplicates. */
  wishes: Wish[];
  owned: Jersey[];
  onClose: () => void;
  onSaved: (w: Wish) => void;
}) {
  const [form, setForm] = useState<WishInput>(() =>
    wish
      ? {
          ...wish,
          season: wish.season ?? '',
          playerName: wish.playerName ?? '',
          playerNumber: wish.playerNumber ?? '',
          size: wish.size ?? '',
          link: wish.link ?? '',
          notes: wish.notes ?? '',
        }
      : EMPTY,
  );
  const [budgetText, setBudgetText] = useState(wish?.budget != null ? String(wish.budget) : '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof WishInput>(key: K, value: WishInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));
  const text = (key: keyof WishInput) => ({
    value: (form[key] as string | null) ?? '',
    onChange: (e: { target: { value: string } }) => set(key, e.target.value as never),
  });

  const alreadyWished = findSameShirt(form, wishes, wish?.id);
  const alreadyOwned = findSameShirt(form, owned);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.club.trim()) {
      setError('Enter the club.');
      return;
    }
    const budget = budgetText.trim() === '' ? null : Number(budgetText);
    if (budget != null && (!Number.isFinite(budget) || budget < 0)) {
      setError('Budget must be a positive number.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const data = { ...form, budget };
      onSaved(wish ? await api.updateWish(wish.id, data) : await api.createWish(data));
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  };

  return (
    <Modal
      title={wish ? 'Edit wish' : 'Add to wishlist'}
      subtitle="Only the club is required."
      onClose={onClose}
      locked={saving}
      wide
    >
      <form onSubmit={submit} className="space-y-5" noValidate>
        <FormError message={error} />
        {alreadyOwned.length > 0 && (
          <DuplicateWarning>
            You already own this shirt:{' '}
            <Link
              to={`/jerseys/${alreadyOwned[0].id}`}
              target="_blank"
              className="font-semibold underline"
            >
              {alreadyOwned[0].club} {alreadyOwned[0].season} {alreadyOwned[0].kitType}
            </Link>
            . Add it anyway if you want another one.
          </DuplicateWarning>
        )}
        {alreadyWished.length > 0 && (
          <DuplicateWarning>
            This shirt is already on your wishlist
            {alreadyWished[0].priority ? ` (${alreadyWished[0].priority})` : ''}.
          </DuplicateWarning>
        )}
        <div className="grid gap-5 sm:grid-cols-[auto_1fr]">
          <div className="flex flex-col items-center gap-3 rounded-2xl bg-ink-950/50 p-4">
            <JerseyArt
              primary={form.primaryColor}
              secondary={form.secondaryColor}
              name={form.playerName}
              number={form.playerNumber}
              className="h-28 w-28"
            />
            <div className="flex gap-3">
              {(
                [
                  ['primaryColor', 'Main'],
                  ['secondaryColor', 'Trim'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex flex-col items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-ink-400"
                >
                  <input
                    type="color"
                    value={form[key]}
                    onChange={(e) => set(key, e.target.value)}
                    className="h-8 w-10 cursor-pointer rounded-md border border-fg/10 bg-transparent"
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
          <div className="grid content-start gap-4 sm:grid-cols-2">
            <label className="block sm:col-span-2">
              <span className="label">Club *</span>
              <input
                className="field"
                {...text('club')}
                placeholder="Manchester United"
                autoFocus
                maxLength={80}
              />
            </label>
            <label className="block">
              <span className="label">Season</span>
              <input className="field" {...text('season')} placeholder="2007/08" maxLength={20} />
            </label>
            <label className="block">
              <span className="label">Kit</span>
              <select className="field" {...text('kitType')}>
                {KIT_TYPES.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <label className="block sm:col-span-2">
            <span className="label">Player</span>
            <input className="field" {...text('playerName')} placeholder="Ronaldo" maxLength={80} />
          </label>
          <label className="block">
            <span className="label">Number</span>
            <input className="field" {...text('playerNumber')} placeholder="7" maxLength={4} />
          </label>
          <label className="block">
            <span className="label">Size</span>
            <select className="field" {...text('size')}>
              <option value="">Any</option>
              {SIZES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="label">Version</span>
            <select className="field" {...text('version')}>
              {VERSIONS.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label className="block sm:col-span-2">
            <span className="label">Budget</span>
            <input
              className="field"
              inputMode="decimal"
              value={budgetText}
              onChange={(e) => setBudgetText(e.target.value)}
              placeholder="Most you’d pay"
            />
          </label>
        </div>

        <fieldset>
          <legend className="label">Priority</legend>
          <div className="grid grid-cols-3 gap-2">
            {PRIORITIES.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => set('priority', p)}
                aria-pressed={form.priority === p}
                className={`rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
                  form.priority === p
                    ? PRIORITY_STYLE[p]
                    : 'border-fg/10 text-ink-400 hover:text-ink-100'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="block">
          <span className="label">Shop link</span>
          <input
            className="field"
            type="url"
            {...text('link')}
            placeholder="https://…"
            maxLength={500}
          />
        </label>
        <label className="block">
          <span className="label">Notes</span>
          <textarea
            className="field min-h-20"
            {...text('notes')}
            placeholder="e.g. Champions League final shirt, long sleeves"
            maxLength={2000}
          />
        </label>

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button className="btn-primary" disabled={saving}>
            {saving ? 'Saving…' : wish ? 'Save changes' : 'Add to wishlist'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
