import {
  ChartColumn,
  FileDown,
  FileSpreadsheet,
  GitCommitHorizontal,
  PenLine,
  Search,
  SlidersHorizontal,
  Star,
  Target,
  Trash2,
  UsersRound,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import { JerseyCard } from '../components/JerseyCard';
import { EmptyState, ErrorState, LoadingGrid } from '../components/States';
import { api, type JerseyScope } from '../lib/api';
import { useAuth } from '../lib/auth';
import { downloadCsv } from '../lib/download';
import { jerseysToRows } from '../lib/importRows';
import { collectionStats, seasonYear } from '../lib/format';
import { useJerseys } from '../lib/useJerseys';
import { CONDITIONS, KIT_TYPES, VERSIONS, type Jersey } from '../lib/types';

const SORTS = {
  newest: { label: 'Recently added', fn: (a: Jersey, b: Jersey) => b.id - a.id },
  seasonDesc: {
    label: 'Season (newest)',
    fn: (a: Jersey, b: Jersey) => seasonYear(b.season) - seasonYear(a.season),
  },
  seasonAsc: {
    label: 'Season (oldest)',
    fn: (a: Jersey, b: Jersey) => seasonYear(a.season) - seasonYear(b.season),
  },
  club: { label: 'Club (A–Z)', fn: (a: Jersey, b: Jersey) => a.club.localeCompare(b.club) },
} as const;
type SortKey = keyof typeof SORTS;

const FILTER_KEYS = ['club', 'season', 'kit', 'condition', 'version'] as const;

function unique(values: (string | null)[]) {
  return [...new Set(values.filter((v): v is string => !!v))];
}

function Stat({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="card px-5 py-4">
      <div className="display text-3xl text-ink-100">{value}</div>
      <div className="text-xs font-medium uppercase tracking-wider text-ink-400">{label}</div>
    </div>
  );
}

export function GalleryPage({ scope }: { scope: JerseyScope }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  const mine = scope === 'mine';
  const { jerseys, loading, error, reload } = useJerseys(mine && ready && !user ? 'showcase' : scope);
  const [params, setParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(() => FILTER_KEYS.some((k) => params.has(k)));

  const q = params.get('q') ?? '';
  const sort = (params.get('sort') as SortKey) in SORTS ? (params.get('sort') as SortKey) : 'newest';
  const onlySigned = params.get('signed') === '1';
  const onlyFav = params.get('fav') === '1';

  const set = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const options = useMemo(
    () => ({
      club: unique(jerseys.map((j) => j.club)).sort((a, b) => a.localeCompare(b)),
      season: unique(jerseys.map((j) => j.season)).sort((a, b) => seasonYear(b) - seasonYear(a)),
      kit: unique([...KIT_TYPES, ...jerseys.map((j) => j.kitType)]),
      condition: unique([...CONDITIONS, ...jerseys.map((j) => j.condition)]),
      version: unique([...VERSIONS, ...jerseys.map((j) => j.version)]),
    }),
    [jerseys],
  );

  const filtered = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const field: Record<(typeof FILTER_KEYS)[number], (j: Jersey) => string> = {
      club: (j) => j.club,
      season: (j) => j.season,
      kit: (j) => j.kitType,
      condition: (j) => j.condition,
      version: (j) => j.version,
    };
    return jerseys
      .filter((j) => {
        if (onlySigned && !j.signed) return false;
        if (onlyFav && !j.favorite) return false;
        for (const key of FILTER_KEYS) {
          const want = params.get(key);
          if (want && field[key](j) !== want) return false;
        }
        if (words.length) {
          const haystack = [
            j.club,
            j.season,
            j.kitType,
            j.playerName,
            j.playerNumber,
            j.league,
            j.competition,
            j.brand,
            j.sponsor,
            j.notes,
          ]
            .join(' ')
            .toLowerCase();
          if (!words.every((w) => haystack.includes(w))) return false;
        }
        return true;
      })
      .sort(SORTS[sort].fn);
  }, [jerseys, q, params, sort, onlySigned, onlyFav]);

  const activeFilters = FILTER_KEYS.filter((k) => params.get(k)).length + +onlySigned + +onlyFav;
  const hasSamples = jerseys.some((j) => j.isSample);

  const stats = collectionStats(jerseys);

  // "My collection" needs an account; send visitors to log in and come back here.
  if (mine && ready && !user) {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }

  return (
    <div className="space-y-8">
      <section className="grid items-end gap-6 lg:grid-cols-[1fr_auto]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-pitch-400">
            {mine ? `${user?.name ?? 'Your'}’s kit room` : 'Personal archive'}
          </p>
          <h1 className="display mt-2 text-5xl leading-[0.95] sm:text-6xl">
            {mine ? 'My Collection' : 'The PG23 Collection'}
          </h1>
          <p className="mt-3 max-w-xl text-ink-300">
            {mine
              ? 'Your shirts, your story. Add, photograph and organise every jersey you own.'
              : 'Every shirt, every season. A catalogue of football jerseys, kept and curated.'}
          </p>
          {(jerseys.length > 0 || mine) && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to="/timeline" className="btn-ghost !py-2">
                <GitCommitHorizontal size={16} /> Club timelines
              </Link>
              <Link to="/players" className="btn-ghost !py-2">
                <UsersRound size={16} /> Players
              </Link>
              {mine && (
                <>
                  <Link to="/stats" className="btn-ghost !py-2">
                    <ChartColumn size={16} /> Stats
                  </Link>
                  <Link to="/goals" className="btn-ghost !py-2">
                    <Target size={16} /> Goals
                  </Link>
                  <Link to="/import" className="btn-ghost !py-2">
                    <FileSpreadsheet size={16} /> Import
                  </Link>
                  {jerseys.length > 0 && (
                    <button
                      className="btn-ghost !py-2"
                      onClick={() =>
                        downloadCsv(
                          jerseysToRows(jerseys),
                          `pg23-collection-${new Date().toISOString().slice(0, 10)}.csv`,
                        )
                      }
                    >
                      <FileDown size={16} /> Export
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat value={stats.total} label="Jerseys" />
          <Stat value={stats.clubs} label="Clubs" />
          <Stat value={stats.signed} label="Signed" />
          <Stat value={stats.span} label="Seasons" />
        </div>
      </section>

      {mine && hasSamples && (
        <div className="card flex flex-col items-start justify-between gap-3 border-gold-400/20 p-4 sm:flex-row sm:items-center">
          <p className="text-sm text-ink-300">
            The jerseys marked <span className="chip">Sample</span> are examples. Remove them once you
            start adding your own.
          </p>
          <button
            className="btn-ghost shrink-0"
            onClick={async () => {
              if (!confirm('Remove all sample jerseys?')) return;
              await api.deleteSamples();
              reload();
            }}
          >
            <Trash2 size={15} /> Remove samples
          </button>
        </div>
      )}

      <section className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <label className="relative flex-1">
            <Search
              size={17}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400"
            />
            <input
              type="search"
              value={q}
              onChange={(e) => set('q', e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && set('q', null)}
              placeholder="Search club, player, season, sponsor…"
              className="field !py-3 !pl-10"
              aria-label="Search jerseys"
            />
          </label>
          <div className="flex gap-2">
            <select
              value={sort}
              onChange={(e) => set('sort', e.target.value === 'newest' ? null : e.target.value)}
              className="field !w-auto !py-3"
              aria-label="Sort"
            >
              {Object.entries(SORTS).map(([k, s]) => (
                <option key={k} value={k}>
                  {s.label}
                </option>
              ))}
            </select>
            <button
              className={`btn-ghost !py-3 ${showFilters ? '!border-pitch-500/40 !text-pitch-300' : ''}`}
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
            >
              <SlidersHorizontal size={16} />
              Filters
              {activeFilters > 0 && (
                <span className="rounded-full bg-pitch-500 px-1.5 text-xs text-on-accent">
                  {activeFilters}
                </span>
              )}
            </button>
          </div>
        </div>

        {showFilters && (
          <div className="card animate-rise grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[repeat(5,1fr)_auto]">
            {(
              [
                ['club', 'Club'],
                ['season', 'Season'],
                ['kit', 'Kit type'],
                ['condition', 'Condition'],
                ['version', 'Version'],
              ] as const
            ).map(([key, label]) => (
              <label key={key}>
                <span className="label">{label}</span>
                <select
                  className="field"
                  value={params.get(key) ?? ''}
                  onChange={(e) => set(key, e.target.value || null)}
                >
                  <option value="">All</option>
                  {options[key].map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
            ))}
            <div className="flex items-end gap-2">
              <button
                className={`btn-ghost ${onlySigned ? '!border-gold-400/40 !text-gold-400' : ''}`}
                onClick={() => set('signed', onlySigned ? null : '1')}
                aria-pressed={onlySigned}
              >
                <PenLine size={15} /> Signed
              </button>
              <button
                className={`btn-ghost ${onlyFav ? '!border-gold-400/40 !text-gold-400' : ''}`}
                onClick={() => set('fav', onlyFav ? null : '1')}
                aria-pressed={onlyFav}
              >
                <Star size={15} /> Favourites
              </button>
            </div>
          </div>
        )}

        {(activeFilters > 0 || q) && !loading && (
          <div className="flex items-center gap-3 text-sm text-ink-400">
            Showing {filtered.length} of {jerseys.length}
            <button
              className="inline-flex items-center gap-1 text-pitch-400 hover:text-pitch-300"
              onClick={() => setParams(sort === 'newest' ? {} : { sort }, { replace: true })}
            >
              <X size={14} /> Clear all
            </button>
          </div>
        )}
      </section>

      {loading && jerseys.length === 0 ? (
        <LoadingGrid />
      ) : error && jerseys.length === 0 ? (
        <ErrorState
          message={error}
          action={
            <button className="btn-ghost" onClick={reload}>
              Try again
            </button>
          }
        />
      ) : jerseys.length === 0 ? (
        <EmptyState
          title={mine ? 'Your kit room is empty' : 'No jerseys yet'}
          text={
            mine
              ? 'Add your first shirt to get your collection started.'
              : 'The first shirts are on their way.'
          }
          action={
            mine ? (
              <Link to="/jerseys/new" className="btn-primary">
                Add your first jersey
              </Link>
            ) : !user ? (
              <Link to="/register" className="btn-primary">
                Start your own collection
              </Link>
            ) : undefined
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState title="No matches" text="No jerseys match your search or filters." />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.map((j, i) => (
            <JerseyCard key={j.id} jersey={j} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}
