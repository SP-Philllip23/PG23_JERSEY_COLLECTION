import { Search, UserRound } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { JerseyImage } from '../components/JerseyImage';
import { EmptyState, ErrorState, LoadingGrid } from '../components/States';
import { useAuth } from '../lib/auth';
import { groupPlayers, playerPath, type PlayerSummary } from '../lib/players';
import { useJerseys } from '../lib/useJerseys';

export function yearsLabel(p: PlayerSummary) {
  if (!p.firstYear) return null;
  return p.firstYear === p.lastYear ? String(p.firstYear) : `${p.firstYear}–${p.lastYear}`;
}

/** Every player whose name is on a shirt in the collection. */
export function PlayersPage() {
  const { user } = useAuth();
  const { jerseys, loading, error, reload } = useJerseys(user ? 'mine' : 'showcase');
  const [q, setQ] = useState('');
  const players = useMemo(() => groupPlayers(jerseys), [jerseys]);
  const shown = players.filter((p) => p.key.includes(q.trim().toLowerCase()));

  if (error) return <ErrorState message={error} action={<button className="btn-ghost" onClick={reload}>Try again</button>} />;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-pitch-400">
          {user ? 'My collection' : 'The PG23 Collection'}
        </p>
        <h1 className="display mt-2 text-5xl leading-[0.95] sm:text-6xl">Players</h1>
        <p className="mt-3 max-w-xl text-ink-300">
          Every name on the back of a shirt, with all their shirts in season order.
        </p>
      </div>

      {loading && !jerseys.length ? (
        <LoadingGrid />
      ) : players.length === 0 ? (
        <EmptyState
          title="No players yet"
          text="Add a player name to a shirt and they show up here."
          action={user ? <Link to="/collection" className="btn-ghost">Go to my collection</Link> : undefined}
        />
      ) : (
        <>
          <label className="relative block max-w-sm">
            <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              type="search"
              className="field !pl-10"
              placeholder="Find a player"
              aria-label="Find a player"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setQ('')}
            />
          </label>
          {shown.length === 0 ? (
            <p className="text-sm text-ink-400">No player called “{q.trim()}”.</p>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {shown.map((p) => {
                // Show their newest shirt, preferably one with a photo.
                const cover = [...p.jerseys].reverse().find((j) => j.photos.length) ?? p.jerseys.at(-1)!;
                return (
                  <Link
                    key={p.key}
                    to={playerPath(p.name)}
                    className="card group block overflow-hidden transition hover:-translate-y-1 hover:border-pitch-500/40"
                  >
                    <div className="aspect-[4/5] bg-ink-950/50">
                      <JerseyImage jersey={cover} />
                    </div>
                    <div className="p-3">
                      <div className="display flex items-center gap-1.5 truncate text-xl">
                        <UserRound size={16} className="shrink-0 text-pitch-400" />
                        <span className="truncate">{p.name}</span>
                      </div>
                      <div className="mt-0.5 text-xs text-ink-400">
                        {p.jerseys.length} shirt{p.jerseys.length === 1 ? '' : 's'} · {p.clubs.length}{' '}
                        {p.clubs.length === 1 ? 'team' : 'teams'}
                        {yearsLabel(p) && ` · ${yearsLabel(p)}`}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
