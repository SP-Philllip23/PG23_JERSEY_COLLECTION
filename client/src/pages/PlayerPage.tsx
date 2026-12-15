import { ArrowLeft, ArrowRight, PenLine, Star } from 'lucide-react';
import { Fragment, useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { JerseyImage } from '../components/JerseyImage';
import { EmptyState, ErrorState } from '../components/States';
import { useAuth } from '../lib/auth';
import { groupPlayers, playerKey } from '../lib/players';
import { useJerseys } from '../lib/useJerseys';
import { yearsLabel } from './PlayersPage';

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className="card px-4 py-3 text-center">
      <div className="display text-3xl tabular-nums">{value}</div>
      <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">{label}</div>
    </div>
  );
}

/** One player's shirts, as a career told in shirts. */
export function PlayerPage() {
  const name = useParams().name ?? '';
  const { user } = useAuth();
  const { jerseys, loading, error, reload } = useJerseys(user ? 'mine' : 'showcase');
  const player = useMemo(
    () => groupPlayers(jerseys).find((p) => p.key === playerKey(name)),
    [jerseys, name],
  );

  const back = (
    <Link to="/players" className="inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-ink-100">
      <ArrowLeft size={16} /> All players
    </Link>
  );

  if (error) return <ErrorState message={error} action={<button className="btn-ghost" onClick={reload}>Try again</button>} />;
  if (loading && !jerseys.length) return <div className="card mx-auto h-96 max-w-5xl animate-pulse" />;
  if (!player) {
    return (
      <div className="space-y-6">
        {back}
        <EmptyState
          title={`No ${name} shirts`}
          text="There are no shirts with this player's name in the collection."
          action={<Link to="/players" className="btn-ghost">See all players</Link>}
        />
      </div>
    );
  }

  const path = player.path;

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      {back}
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-pitch-400">Player</p>
        <h1 className="display mt-2 text-5xl leading-[0.95] sm:text-7xl">{player.name}</h1>
        {player.numbers.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {player.numbers.map((n) => (
              <span key={n} className="chip font-display !text-base font-bold text-ink-100">
                #{n}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat value={player.jerseys.length} label={player.jerseys.length === 1 ? 'Shirt' : 'Shirts'} />
        <Stat value={player.clubs.length} label={player.clubs.length === 1 ? 'Team' : 'Teams'} />
        <Stat value={yearsLabel(player) ?? '–'} label="Seasons" />
        <Stat value={player.signed} label="Signed" />
      </div>

      {path.length > 1 && (
        <section className="card p-5">
          <h2 className="label">Career in shirts</h2>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-2">
            {path.map((club, i) => (
              <Fragment key={`${i}-${club}`}>
                {i > 0 && <ArrowRight size={15} className="text-ink-400" />}
                <span className="display text-lg">{club}</span>
              </Fragment>
            ))}
          </div>
        </section>
      )}

      <section aria-label="Shirts in season order">
        <ol className="relative space-y-4 border-l-2 border-fg/10 pl-6 sm:pl-8">
          {player.jerseys.map((j) => (
            <li key={j.id} className="relative">
              <span
                className="absolute -left-[31px] top-6 h-3.5 w-3.5 rounded-full border-2 border-ink-900 ring-1 ring-fg/25 sm:-left-[39px]"
                style={{ background: j.primaryColor }}
                aria-hidden="true"
              />
              <Link
                to={`/jerseys/${j.id}`}
                className="card flex items-center gap-4 p-3 transition hover:-translate-y-0.5 hover:border-pitch-500/40"
              >
                <div className="h-24 w-20 shrink-0 overflow-hidden rounded-lg bg-ink-950/50">
                  <JerseyImage jersey={j} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="display text-sm text-pitch-400">{j.season}</div>
                  <div className="display truncate text-2xl">{j.club}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-400">
                    <span className="chip">{j.kitType}</span>
                    {j.playerNumber && <span className="chip">#{j.playerNumber}</span>}
                    {j.competition && <span className="chip">{j.competition}</span>}
                    {j.signed && (
                      <span className="chip border-gold-400/30 text-gold-400">
                        <PenLine size={11} /> Signed
                      </span>
                    )}
                    {j.favorite && <Star size={14} className="fill-gold-400 text-gold-400" />}
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
