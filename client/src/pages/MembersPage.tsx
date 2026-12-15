import { Heart, Search, Shirt, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Avatar } from '../components/Avatar';
import { JerseyCard } from '../components/JerseyCard';
import { EmptyState, ErrorState } from '../components/States';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { PopularJersey, PublicMember } from '../lib/types';

/** Every member who chose to share their collection. */
export function MembersPage() {
  const { user } = useAuth();
  const [members, setMembers] = useState<PublicMember[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [popular, setPopular] = useState<PopularJersey[]>([]);

  useEffect(() => {
    api.listMembers().then(setMembers, (e: Error) => setError(e.message));
    api.popular().then(setPopular, () => setPopular([])); // a nice extra; the page works without it
  }, []);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!members || !needle) return members ?? [];
    return members.filter((m) =>
      [m.name, m.handle, m.bio ?? ''].some((s) => s.toLowerCase().includes(needle)),
    );
  }, [members, q]);

  return (
    <div className="space-y-8">
      <section>
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-pitch-400">The dressing room</p>
        <h1 className="display mt-2 text-5xl leading-[0.95] sm:text-6xl">Members</h1>
        <p className="mt-3 max-w-xl text-ink-300">
          Fans who share their kit rooms. Open a collection to see every shirt they own.
        </p>
        {user && !user.isPublic && (
          <p className="mt-4 text-sm text-ink-400">
            Want to be listed here?{' '}
            <Link to="/profile" className="font-semibold text-pitch-300 hover:underline">
              Share your collection from your profile
            </Link>
            .
          </p>
        )}
      </section>

      {error ? (
        <ErrorState message={error} />
      ) : !members ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="card h-28 animate-pulse" />
          ))}
        </div>
      ) : members.length === 0 ? (
        <EmptyState
          title="No public collections yet"
          text="When members choose to share their collection, they’ll show up here."
          action={
            user ? (
              <Link to="/profile" className="btn-primary">
                Share mine
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          {members.length > 6 && (
            <label className="relative block max-w-md">
              <Search size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
              <input
                type="search"
                className="field !pl-10"
                placeholder="Search members"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && setQ('')}
              />
            </label>
          )}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((m) => (
              <Link
                key={m.handle}
                to={`/u/${m.handle}`}
                className="card group flex items-center gap-4 p-5 transition hover:-translate-y-0.5 hover:border-pitch-500/40"
              >
                <Avatar user={m} className="h-14 w-14 rounded-2xl text-lg" />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-ink-100 group-hover:text-pitch-300">{m.name}</div>
                  <div className="flex items-center gap-2 truncate text-xs text-ink-400">
                    /u/{m.handle}
                    {m.likeCount > 0 && (
                      <span className="inline-flex items-center gap-0.5" title={`${m.likeCount} likes`}>
                        · <Heart size={11} aria-hidden /> {m.likeCount}
                      </span>
                    )}
                  </div>
                  {m.bio && <p className="mt-1 line-clamp-2 text-sm text-ink-300">{m.bio}</p>}
                </div>
                <div className="shrink-0 text-center">
                  <div className="display text-2xl text-ink-100">{m.jerseyCount}</div>
                  <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-ink-400">
                    <Shirt size={11} /> Shirts
                  </div>
                </div>
              </Link>
            ))}
          </div>
          {shown.length === 0 && (
            <p className="flex items-center gap-2 text-sm text-ink-400">
              <Users size={16} /> No members match “{q}”.
            </p>
          )}

          {popular.length > 0 && (
            <section className="space-y-4 pt-4">
              <div>
                <h2 className="display flex items-center gap-2 text-3xl">
                  <Heart size={22} className="text-[#e4252b]" aria-hidden /> Most liked shirts
                </h2>
                <p className="mt-1 text-sm text-ink-400">The fans’ favourites from every public collection.</p>
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {popular.map(({ jersey, owner }, i) => (
                  <div key={jersey.id} className="space-y-2">
                    <JerseyCard jersey={jersey} index={i} />
                    <Link
                      to={`/u/${owner.handle}`}
                      className="block truncate px-1 text-xs text-ink-400 hover:text-pitch-300"
                    >
                      from {owner.name}’s collection
                    </Link>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
