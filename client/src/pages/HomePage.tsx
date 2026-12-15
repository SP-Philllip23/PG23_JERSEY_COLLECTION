import { ArrowRight, CalendarRange, PenLine, Plus, Search, Shirt, Trophy, Users } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router';
import { HomeShirtsDialog } from '../components/HomeShirtsDialog';
import { JerseyArt } from '../components/JerseyArt';
import { JerseyCard } from '../components/JerseyCard';
import { JerseyImage } from '../components/JerseyImage';
import { LoadingGrid } from '../components/States';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { collectionStats } from '../lib/format';
import { useJerseys } from '../lib/useJerseys';
import type { Jersey } from '../lib/types';

/** Faint pitch markings drawn behind the hero. */
function PitchLines() {
  return (
    <svg
      viewBox="0 0 1200 600"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 h-full w-full text-fg/[0.07]"
      aria-hidden="true"
    >
      <defs>
        <pattern id="mow" width="120" height="600" patternUnits="userSpaceOnUse">
          <rect width="60" height="600" fill="rgb(22 184 106 / 0.035)" />
        </pattern>
      </defs>
      <rect width="1200" height="600" fill="url(#mow)" />
      <g fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="30" y="30" width="1140" height="540" rx="4" />
        <line x1="600" y1="30" x2="600" y2="570" />
        <circle cx="600" cy="300" r="90" />
        <circle cx="600" cy="300" r="4" fill="currentColor" />
        <rect x="30" y="160" width="170" height="280" />
        <rect x="30" y="230" width="60" height="140" />
        <path d="M200 240 A 80 80 0 0 1 200 360" />
        <rect x="1000" y="160" width="170" height="280" />
        <rect x="1110" y="230" width="60" height="140" />
        <path d="M1000 240 A 80 80 0 0 0 1000 360" />
      </g>
    </svg>
  );
}

/**
 * Up to five shirts fanned out like they are hanging in a dressing room. The first shirt
 * goes in the middle (in front), then left, right, far left and far right. Phones show
 * the middle three.
 */
function ShirtFan({ jerseys: ordered }: { jerseys: Jersey[] }) {
  // Left to right on screen: far left, left, middle, right, far right.
  const jerseys = [ordered[3], ordered[1], ordered[0], ordered[2], ordered[4]];
  const placeholders = [
    { primary: '#1f3b73', secondary: '#ffffff', number: '9' },
    { primary: '#e7ebf3', secondary: '#0b0f17', number: '10' },
    { primary: '#da291c', secondary: '#ffffff', number: '7', name: 'Ronaldo' },
    { primary: '#f5c451', secondary: '#0b0f17', number: '23' },
    { primary: '#138a43', secondary: '#ffffff', number: '11' },
  ];
  const slots = [
    'hidden sm:block left-0 top-20 w-[25%] -rotate-[12deg] z-0',
    'left-0 top-10 w-[46%] -rotate-[9deg] z-10 sm:left-[13%] sm:top-12 sm:w-[30%] sm:-rotate-[6deg]',
    'left-1/2 top-0 w-[46%] -translate-x-1/2 z-20 sm:top-4 sm:w-[34%]',
    'right-0 top-10 w-[46%] rotate-[9deg] z-10 sm:right-[13%] sm:top-12 sm:w-[30%] sm:rotate-[6deg]',
    'hidden sm:block right-0 top-20 w-[25%] rotate-[12deg] z-0',
  ];

  return (
    <div className="relative mx-auto h-[300px] w-full max-w-[440px] sm:h-[360px] sm:max-w-[600px]">
      {slots.map((pos, i) => {
        const j = jerseys[i];
        const p = placeholders[i];
        const inner = j ? (
          <JerseyImage jersey={j} />
        ) : (
          <div className="flex h-full items-center justify-center">
            <JerseyArt
              primary={p.primary}
              secondary={p.secondary}
              number={p.number}
              name={'name' in p ? p.name : null}
              className="h-4/5 w-4/5" />
          </div>
        );
        const box = `card absolute overflow-hidden transition duration-300 hover:z-30 hover:-translate-y-2 ${pos}`;
        return j ? (
          <Link key={i} to={`/jerseys/${j.id}`} className={box} title={`${j.club} ${j.season}`}>
            <div className="aspect-[4/5] bg-ink-950/50">{inner}</div>
            <div className="display truncate px-3 py-2 text-sm">{j.club}</div>
          </Link>
        ) : (
          <div key={i} className={box}>
            <div className="aspect-[4/5] bg-ink-950/50">{inner}</div>
          </div>
        );
      })}
    </div>
  );
}

function ScoreCell({ value, label }: { value: ReactNode; label: string }) {
  return (
    <div className="px-4 py-5 text-center sm:px-6">
      <div className="display text-4xl tabular-nums text-ink-100 sm:text-5xl">{value}</div>
      <div className="mt-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-ink-400">{label}</div>
    </div>
  );
}

function Feature({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <div className="card p-6">
      <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-pitch-500/10 text-pitch-400">
        {icon}
      </div>
      <h3 className="display text-2xl">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-ink-300">{text}</p>
    </div>
  );
}

export function HomePage() {
  const { jerseys, loading } = useJerseys('showcase');
  const { user } = useAuth();
  const navigate = useNavigate();
  const [q, setQ] = useState('');

  const stats = collectionStats(jerseys);
  const newest = [...jerseys].sort((a, b) => b.id - a.id);
  const favourites = newest.filter((j) => j.favorite);
  const showcase = [...favourites, ...newest.filter((j) => !j.favorite)];

  // The shirts the site owner picked for the top of the page; empty spots are filled
  // with favourites and the newest shirts.
  const [homeIds, setHomeIds] = useState<number[]>([]);
  const [choosing, setChoosing] = useState(false);
  useEffect(() => {
    api.homeShirts().then((r) => setHomeIds(r.ids), () => undefined);
  }, []);
  const picked = homeIds
    .map((id) => jerseys.find((j) => j.id === id))
    .filter((j): j is Jersey => !!j);
  const fan = [...picked, ...showcase.filter((j) => !picked.includes(j))].slice(0, 5);
  const clubs = [...new Set(jerseys.map((j) => j.club))].sort((a, b) => a.localeCompare(b));

  return (
    <div className="space-y-20 sm:space-y-24">
      {/* Hero */}
      <section className="relative -mx-4 -mt-6 overflow-hidden border-b border-fg/[0.06] sm:-mx-6">
        <PitchLines />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-ink-900" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.1fr_1fr]">
          <div className="animate-rise">
            <p className="inline-flex items-center gap-2 rounded-full border border-pitch-500/30 bg-pitch-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-pitch-300">
              <span className="h-1.5 w-1.5 rounded-full bg-pitch-400" />
              Football shirt archive
            </p>
            <h1 className="display mt-5 text-6xl leading-[0.9] sm:text-7xl lg:text-8xl">
              Every shirt
              <br />
              tells a <span className="text-pitch-400">match</span> story
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-ink-300">
              Welcome to PG23, my personal collection of football jerseys. I love the game, and my
              heart belongs to <span className="font-semibold text-[#e4252b]">Manchester United</span>.
              My favourite player is{' '}
              <span className="font-semibold text-ink-100">Cristiano Ronaldo</span>, and nothing
              beats seeing the famous number 7 on a United shirt. Glory Glory Man United!
            </p>
            <p className="mt-3 max-w-lg leading-relaxed text-ink-400">
              Every shirt here means something to me. Home, away, retro or signed, each one is
              catalogued by season, player and the story behind it.
            </p>

            <form
              className="mt-8 flex max-w-lg gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                navigate(q.trim() ? `/showcase?q=${encodeURIComponent(q.trim())}` : '/showcase');
              }}
            >
              <label className="relative flex-1">
                <Search
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400"
                />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search a club, player or season"
                  className="field !py-3 !pl-10"
                  aria-label="Search the collection"
                />
              </label>
              <button className="btn-primary !px-5">Search</button>
            </form>

            <div className="mt-5 flex flex-wrap gap-3">
              <Link to="/showcase" className="btn-ghost">
                Explore the collection <ArrowRight size={16} />
              </Link>
              <Link to="/members" className="btn-ghost">
                <Users size={16} /> Members’ collections
              </Link>
              {user && (
                <Link to="/jerseys/new" className="btn-ghost">
                  <Plus size={16} /> Add a jersey
                </Link>
              )}
            </div>
          </div>

          <div className="animate-rise [animation-delay:120ms]">
            <ShirtFan jerseys={fan} />
            {user?.role === 'owner' && jerseys.length > 0 && (
              <div className="mt-4 flex justify-center">
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-ink-400 transition hover:bg-fg/[0.05] hover:text-ink-100"
                  onClick={() => setChoosing(true)}
                >
                  <PenLine size={15} /> Choose these shirts
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {choosing && (
        <HomeShirtsDialog
          jerseys={jerseys}
          chosen={picked.map((j) => j.id)}
          onClose={() => setChoosing(false)}
          onSaved={(ids) => {
            setHomeIds(ids);
            setChoosing(false);
          }}
        />
      )}

      {/* Scoreboard */}
      <section aria-label="Collection at a glance">
        <div className="card grid grid-cols-2 divide-fg/[0.06] overflow-hidden sm:grid-cols-4 sm:divide-x [&>*:nth-child(-n+2)]:border-b [&>*:nth-child(-n+2)]:border-fg/[0.06] sm:[&>*:nth-child(-n+2)]:border-b-0">
          <ScoreCell value={loading ? '–' : stats.total} label="Jerseys" />
          <ScoreCell value={loading ? '–' : stats.clubs} label="Clubs" />
          <ScoreCell value={loading ? '–' : stats.signed} label="Signed" />
          <ScoreCell value={loading ? '–' : stats.span} label="Seasons" />
        </div>
      </section>

      {/* Featured shirts */}
      <section className="space-y-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-pitch-400">
              {favourites.length ? 'Starting lineup' : 'Latest signings'}
            </p>
            <h2 className="display mt-2 text-4xl sm:text-5xl">
              {favourites.length ? 'Favourite shirts' : 'Newest in the collection'}
            </h2>
          </div>
          <Link to="/showcase" className="hidden shrink-0 items-center gap-1 text-sm font-semibold text-pitch-400 hover:text-pitch-300 sm:inline-flex">
            See all {stats.total || ''} <ArrowRight size={15} />
          </Link>
        </div>
        {loading && jerseys.length === 0 ? (
          <LoadingGrid />
        ) : showcase.length ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {showcase.slice(0, 4).map((j, i) => (
              <JerseyCard key={j.id} jersey={j} index={i} />
            ))}
          </div>
        ) : (
          <div className="card p-10 text-center text-ink-300">
            The kit room is empty for now. The first shirts are on their way.
          </div>
        )}
        <Link to="/showcase" className="btn-ghost w-full sm:hidden">
          See the full collection <ArrowRight size={16} />
        </Link>
      </section>

      {/* What's inside */}
      <section className="space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-pitch-400">
            Inside the kit room
          </p>
          <h2 className="display mt-2 text-4xl sm:text-5xl">More than a shirt</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <Feature
            icon={<CalendarRange size={20} />}
            title="Every era"
            text="Shirts from classic retro seasons to this year's kits, sorted by season so you can follow how a club's look has changed."
          />
          <Feature
            icon={<Shirt size={20} />}
            title="Home, away and beyond"
            text="Home, away, third, goalkeeper and special editions, with the maker, sponsor, size and condition recorded for each."
          />
          <Feature
            icon={<PenLine size={20} />}
            title="Signed and match worn"
            text="Autographed shirts, player issues and match-worn pieces are marked clearly, so the rare ones stand out."
          />
        </div>
      </section>

      {/* Clubs board */}
      {clubs.length > 0 && (
        <section className="space-y-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-pitch-400">
              The league table
            </p>
            <h2 className="display mt-2 text-4xl sm:text-5xl">Clubs in the collection</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {clubs.map((club) => (
              <Link
                key={club}
                to={`/showcase?club=${encodeURIComponent(club)}`}
                className="chip !px-3.5 !py-1.5 !text-sm transition hover:border-pitch-500/40 hover:text-pitch-300"
              >
                {club}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Closing call to action */}
      <section className="card relative overflow-hidden px-6 py-12 text-center sm:px-12 sm:py-16">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(600px_300px_at_50%_0%,rgb(22_184_106/0.18),transparent_70%)]" />
        <div className="relative">
          <Trophy className="mx-auto text-gold-400" size={32} />
          <h2 className="display mt-4 text-4xl sm:text-5xl">Kick off</h2>
          <p className="mx-auto mt-3 max-w-md text-ink-300">
            Browse the full collection, filter by club, season or kit, and open any shirt to see
            its details and photos. Or create a free account and build a collection of your own.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link to="/showcase" className="btn-primary !px-6 !py-3 !text-base">
              Enter the collection <ArrowRight size={18} />
            </Link>
            <Link
              to={user ? '/collection' : '/register'}
              className="btn-ghost !px-6 !py-3 !text-base"
            >
              {user ? 'Go to my collection' : 'Start your own collection'}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
