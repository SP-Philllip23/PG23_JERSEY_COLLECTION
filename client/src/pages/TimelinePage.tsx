import { ChevronLeft, ChevronRight, PenLine, Star } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { Link, useSearchParams } from 'react-router';
import { JerseyImage } from '../components/JerseyImage';
import { EmptyState, ErrorState } from '../components/States';
import { useAuth } from '../lib/auth';
import { playerLine, seasonYear } from '../lib/format';
import type { Jersey } from '../lib/types';
import { useJerseys } from '../lib/useJerseys';

/** One club's shirts in season order, split into decades, on a scrollable track. */
export function TimelinePage() {
  const { user, ready } = useAuth();
  const { jerseys, loading, error, reload } = useJerseys(user ? 'mine' : 'showcase');
  const [params, setParams] = useSearchParams();
  const track = useRef<HTMLDivElement>(null);

  // Clubs, the one with the most shirts first.
  const clubs = useMemo(() => {
    const counts = new Map<string, number>();
    for (const j of jerseys) counts.set(j.club, (counts.get(j.club) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [jerseys]);

  const wanted = params.get('club');
  const club = clubs.find(([c]) => c === wanted)?.[0] ?? clubs[0]?.[0] ?? null;

  const { decades, undated } = useMemo(() => {
    const mine = jerseys.filter((j) => j.club === club);
    const dated = mine
      .filter((j) => seasonYear(j.season))
      .sort(
        (a, b) => seasonYear(a.season) - seasonYear(b.season) || a.kitType.localeCompare(b.kitType),
      );
    const groups = new Map<number, Jersey[]>();
    for (const j of dated) {
      const d = Math.floor(seasonYear(j.season) / 10) * 10;
      groups.set(d, [...(groups.get(d) ?? []), j]);
    }
    return { decades: [...groups], undated: mine.filter((j) => !seasonYear(j.season)) };
  }, [jerseys, club]);

  // Start at the beginning of the track whenever the club changes.
  useEffect(() => {
    track.current?.scrollTo({ left: 0 });
  }, [club]);

  if (!ready || (loading && jerseys.length === 0))
    return <div className="card h-96 animate-pulse" />;
  if (error && jerseys.length === 0) {
    return (
      <ErrorState
        message={error}
        action={
          <button className="btn-ghost" onClick={reload}>
            Try again
          </button>
        }
      />
    );
  }
  if (!club) {
    return (
      <EmptyState
        title="No shirts yet"
        text="Add shirts to your collection to see each club’s story season by season."
        action={
          user ? (
            <Link to="/jerseys/new" className="btn-primary">
              Add a jersey
            </Link>
          ) : undefined
        }
      />
    );
  }

  const count = decades.reduce((n, [, list]) => n + list.length, 0) + undated.length;
  const years = decades.flatMap(([, list]) => list.map((j) => seasonYear(j.season)));
  const scroll = (dir: number) =>
    track.current?.scrollBy({ left: dir * track.current.clientWidth * 0.8, behavior: 'smooth' });

  return (
    <div className="space-y-8">
      <section className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-pitch-400">
            Season by season
          </p>
          <h1 className="display mt-2 text-5xl leading-[0.95] sm:text-6xl">{club}</h1>
          <p className="mt-3 text-ink-300">
            {count} {count === 1 ? 'shirt' : 'shirts'}
            {years.length > 0 &&
              ` from ${Math.min(...years)}${Math.max(...years) !== Math.min(...years) ? ` to ${Math.max(...years)}` : ''}`}
            {!user && ' in the PG23 Collection'}
          </p>
        </div>
        <div className="flex items-end gap-2">
          <label className="flex-1 sm:w-72 sm:flex-none">
            <span className="label">Club</span>
            <select
              className="field"
              value={club}
              onChange={(e) => setParams({ club: e.target.value }, { replace: true })}
            >
              {clubs.map(([c, n]) => (
                <option key={c} value={c}>
                  {c} ({n})
                </option>
              ))}
            </select>
          </label>
          <button
            className="btn-ghost !px-2.5 !py-3"
            onClick={() => scroll(-1)}
            aria-label="Scroll back in time"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            className="btn-ghost !px-2.5 !py-3"
            onClick={() => scroll(1)}
            aria-label="Scroll forward in time"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </section>

      <section>
        <div
          ref={track}
          className="flex snap-x gap-8 overflow-x-auto pb-6 [scrollbar-width:thin]"
          tabIndex={0}
          aria-label={`${club} shirts in season order`}
        >
          {decades.map(([decade, list]) => (
            <div key={decade} className="shrink-0 snap-start">
              <div className="display mb-3 text-3xl text-ink-400">{decade}s</div>
              {/* The line the shirts hang from */}
              <div className="relative">
                <div className="absolute inset-x-0 top-[9px] h-0.5 rounded-full bg-fg/10" />
                <ol className="relative flex gap-4">
                  {list.map((j) => (
                    <TimelineShirt key={j.id} jersey={j} />
                  ))}
                </ol>
              </div>
            </div>
          ))}
          {undated.length > 0 && (
            <div className="shrink-0 snap-start">
              <div className="display mb-3 text-3xl text-ink-400">Season unknown</div>
              <div className="relative">
                <div className="absolute inset-x-0 top-[9px] h-0.5 rounded-full bg-fg/10" />
                <ol className="relative flex gap-4">
                  {undated.map((j) => (
                    <TimelineShirt key={j.id} jersey={j} />
                  ))}
                </ol>
              </div>
            </div>
          )}
        </div>
      </section>

      {clubs.length > 1 && (
        <section>
          <h2 className="label">Other clubs</h2>
          <div className="flex flex-wrap gap-2">
            {clubs
              .filter(([c]) => c !== club)
              .map(([c, n]) => (
                <button
                  key={c}
                  className="chip !px-3.5 !py-1.5 !text-sm transition hover:border-pitch-500/40 hover:text-pitch-300"
                  onClick={() => setParams({ club: c }, { replace: true })}
                >
                  {c} <span className="text-ink-400">{n}</span>
                </button>
              ))}
          </div>
        </section>
      )}
    </div>
  );
}

function TimelineShirt({ jersey: j }: { jersey: Jersey }) {
  const player = playerLine(j);
  return (
    <li className="w-44 shrink-0">
      {/* The dot on the line, in the shirt's colours */}
      <span
        className="mx-auto block h-5 w-5 rounded-full border-[3px] border-ink-900"
        style={{
          background: `linear-gradient(135deg, ${j.primaryColor} 50%, ${j.secondaryColor} 50%)`,
        }}
        aria-hidden="true"
      />
      <div className="mt-2 text-center text-sm font-semibold text-pitch-400">{j.season || '—'}</div>
      <Link
        to={`/jerseys/${j.id}`}
        className="card group mt-2 block overflow-hidden transition hover:-translate-y-1 hover:border-fg/15"
      >
        <div className="relative aspect-[4/5] bg-ink-950/50">
          <JerseyImage jersey={j} />
          <div className="absolute left-2 top-2 flex gap-1">
            {j.signed && (
              <span
                className="chip border-gold-400/30 bg-ink-950/70 !px-1.5 text-gold-400 backdrop-blur"
                title="Signed"
              >
                <PenLine size={11} />
              </span>
            )}
          </div>
          {j.favorite && (
            <Star
              size={16}
              className="absolute right-2 top-2 fill-gold-400 text-gold-400"
              aria-label="Favourite"
            />
          )}
        </div>
        <div className="p-3">
          <div className="text-sm font-semibold text-ink-100">{j.kitType}</div>
          <div className="truncate text-xs text-ink-400">{player ?? j.version}</div>
        </div>
      </Link>
    </li>
  );
}
