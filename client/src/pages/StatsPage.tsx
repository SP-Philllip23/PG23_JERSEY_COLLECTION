import { CalendarClock, Gem, History, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, Navigate } from 'react-router';
import { BarChart } from '../components/BarChart';
import { JerseyImage } from '../components/JerseyImage';
import { EmptyState, ErrorState } from '../components/States';
import { useAuth } from '../lib/auth';
import { formatMoney, jerseyTitle } from '../lib/format';
import { playerPath } from '../lib/players';
import { collectionInsights, type Bar } from '../lib/stats';
import type { Jersey } from '../lib/types';
import { useJerseys } from '../lib/useJerseys';

function Tile({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div className="card px-5 py-4">
      <div className="text-xs font-semibold uppercase tracking-wider text-ink-400">{label}</div>
      <div className="mt-1 text-3xl font-semibold text-ink-100">{value}</div>
      {note && <div className="mt-0.5 text-xs text-ink-400">{note}</div>}
    </div>
  );
}

function Highlight({ icon, label, jersey, detail }: {
  icon: ReactNode;
  label: string;
  jersey: Jersey | null;
  detail: (j: Jersey) => string;
}) {
  if (!jersey) return null;
  return (
    <Link
      to={`/jerseys/${jersey.id}`}
      className="card group flex items-center gap-4 p-4 transition hover:-translate-y-0.5 hover:border-fg/15"
    >
      <div className="h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-ink-950/50">
        <JerseyImage jersey={jersey} />
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-pitch-400">
          {icon} {label}
        </div>
        <div className="display mt-1 truncate text-xl leading-tight">{jersey.club}</div>
        <div className="truncate text-sm text-ink-400">{detail(jersey)}</div>
      </div>
    </Link>
  );
}

/** A bar that opens My collection searched for its name (league, maker or sponsor). */
const search = (b: Bar) => (b.label === 'Other' ? null : `/collection?q=${encodeURIComponent(b.label)}`);

export function StatsPage() {
  const { user, ready } = useAuth();
  const { jerseys, loading, error, reload } = useJerseys(user ? 'mine' : 'showcase');

  if (ready && !user) return <Navigate to="/login?next=/stats" replace />;
  if (!ready || (loading && jerseys.length === 0)) {
    return (
      <div className="space-y-6">
        <div className="card h-40 animate-pulse" />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card h-72 animate-pulse" />
          <div className="card h-72 animate-pulse" />
        </div>
      </div>
    );
  }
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
  if (jerseys.length === 0) {
    return (
      <EmptyState
        title="No stats yet"
        text="Add some shirts to your collection and your stats will appear here."
        action={
          <Link to="/jerseys/new" className="btn-primary">
            Add a jersey
          </Link>
        }
      />
    );
  }

  const s = collectionInsights(jerseys);
  const money = (v: number) => formatMoney(v) ?? '0';
  const signedShare = Math.round((s.signed / s.total) * 100);

  return (
    <div className="space-y-8">
      <section>
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-pitch-400">Match report</p>
        <h1 className="display mt-2 text-5xl leading-[0.95] sm:text-6xl">Collection Stats</h1>
        <div className="mt-6 grid items-stretch gap-4 lg:grid-cols-[auto_1fr]">
          <div className="card flex flex-col justify-center px-7 py-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-ink-400">Jerseys</div>
            <div className="text-6xl font-semibold leading-none text-ink-100">{s.total}</div>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Tile label="Clubs" value={s.clubs} />
            <Tile label="Signed" value={s.signed} note={`${signedShare}% of the collection`} />
            <Tile
              label="Spent"
              value={money(s.spent)}
              note={s.pricedCount < s.total ? `on ${s.pricedCount} of ${s.total} shirts with a price` : undefined}
            />
            <Tile
              label="Seasons"
              value={
                s.oldest && s.newestSeason
                  ? `${s.oldest.season.slice(0, 4)}–${s.newestSeason.season.slice(0, 4)}`
                  : '—'
              }
            />
          </div>
        </div>
      </section>

      {s.valuedCount > 0 && <ValueCard s={s} money={money} />}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="Highlights">
        <Highlight
          icon={<History size={13} />}
          label="Oldest shirt"
          jersey={s.oldest}
          detail={(j) => `${j.season} · ${j.kitType}`}
        />
        <Highlight
          icon={<CalendarClock size={13} />}
          label="Newest season"
          jersey={s.newestSeason}
          detail={(j) => `${j.season} · ${j.kitType}`}
        />
        <Highlight
          icon={<Gem size={13} />}
          label="Most expensive"
          jersey={s.priciest}
          detail={(j) => `${money(j.pricePaid ?? 0)} · ${j.season}`}
        />
        <Highlight
          icon={<Sparkles size={13} />}
          label="Latest addition"
          jersey={s.latestAdded}
          detail={(j) => `${j.season} · ${j.kitType}`}
        />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <BarChart
          title="Top clubs"
          subtitle="Shirts per club. Click a club to see its timeline."
          bars={s.topClubs}
          unit="shirts"
          linkFor={(b) => (b.label === 'Other' ? null : `/timeline?club=${encodeURIComponent(b.label)}`)}
        />
        <BarChart
          title="Players"
          subtitle={`${s.filled.players} of ${s.total} shirts have a player name. Click one to see their shirts.`}
          bars={s.players}
          unit="shirts"
          linkFor={(b) => (b.label === 'Other' ? null : playerPath(b.label))}
          empty="Add player names to your shirts to see this."
        />
        <BarChart
          title="Leagues"
          subtitle={`${s.filled.leagues} of ${s.total} shirts have a league`}
          bars={s.leagues}
          unit="shirts"
          linkFor={search}
          empty="Pick a league on your shirts to see this."
        />
        <BarChart
          title="Kit makers"
          subtitle={`${s.filled.makers} of ${s.total} shirts have a maker`}
          bars={s.makers}
          unit="shirts"
          linkFor={search}
          empty="Pick a manufacturer on your shirts to see this."
        />
        <BarChart
          title="Sponsors"
          subtitle={`${s.filled.sponsors} of ${s.total} shirts have a sponsor`}
          bars={s.sponsors}
          unit="shirts"
          linkFor={search}
          empty="Pick a sponsor on your shirts to see this."
        />
        <BarChart
          title="Shirts by decade"
          subtitle="By the season each shirt is from"
          bars={s.decades}
          orientation="vertical"
          unit="shirts"
          empty="Add seasons to your shirts to see this."
        />
        <BarChart title="Kit types" subtitle="Home, away, retro and more" bars={s.kits} unit="shirts" />
        <BarChart title="Versions" subtitle="Replica, authentic, match worn…" bars={s.versions} unit="shirts" />
        <div className="grid lg:col-span-2">
          <BarChart
            title="Spending by year"
            subtitle="Price paid, by the year you got each shirt"
            bars={s.spending}
            orientation="vertical"
            format={money}
            empty="Add the date you got a shirt and the price you paid to see your spending."
          />
        </div>
      </div>
    </div>
  );
}

/** Estimated value of the collection, and how that compares with what was paid. */
function ValueCard({
  s,
  money,
}: {
  s: ReturnType<typeof collectionInsights>;
  money: (v: number) => string;
}) {
  const up = s.gain >= 0;
  const pct = s.gainPaid > 0 ? Math.round((s.gain / s.gainPaid) * 100) : null;
  return (
    <section className="card grid gap-6 p-6 sm:grid-cols-3 sm:p-7" aria-label="Collection value">
      <div>
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-ink-400">
          <Gem size={13} /> Estimated value
        </div>
        <div className="mt-1 text-4xl font-semibold leading-tight text-ink-100">{money(s.value)}</div>
        <div className="mt-1 text-xs text-ink-400">
          {s.valuedCount < s.total
            ? `${s.valuedCount} of ${s.total} shirts have a value`
            : 'Every shirt has a value'}
        </div>
      </div>
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-ink-400">
          {up ? 'Gain' : 'Loss'} on what you paid
        </div>
        {s.gainCount ? (
          <>
            <div className="mt-1 flex items-center gap-2 text-4xl font-semibold leading-tight text-ink-100">
              {up ? (
                <TrendingUp size={26} className="text-pitch-400" aria-hidden />
              ) : (
                <TrendingDown size={26} className="text-red-400" aria-hidden />
              )}
              {up ? '+' : '−'}
              {money(Math.abs(s.gain))}
            </div>
            <div className="mt-1 text-xs text-ink-400">
              {pct != null && `${up ? '+' : '−'}${Math.abs(pct)}% · `}
              on {s.gainCount} shirt{s.gainCount === 1 ? '' : 's'} with a price and a value
            </div>
          </>
        ) : (
          <div className="mt-2 text-sm text-ink-400">
            Add the price paid to valued shirts to see this.
          </div>
        )}
      </div>
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-ink-400">Most valuable</div>
        {s.mostValuable && (
          <Link
            to={`/jerseys/${s.mostValuable.id}`}
            className="mt-1 block font-semibold text-ink-100 hover:text-pitch-300"
          >
            {jerseyTitle(s.mostValuable)}
            <span className="block text-sm font-normal text-ink-400">
              {money(s.mostValuable.estimatedValue ?? 0)} · {s.mostValuable.season}
            </span>
          </Link>
        )}
      </div>
    </section>
  );
}
