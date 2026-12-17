import { CalendarDays, Check, Copy, Pencil, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Avatar } from '../components/Avatar';
import { JerseyCard } from '../components/JerseyCard';
import { ProfileCover } from '../components/ProfileCover';
import { EmptyState, ErrorState, LoadingGrid } from '../components/States';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { collectionStats } from '../lib/format';
import type { PublicCollection } from '../lib/types';

/** Someone's shared collection at /u/:handle. Prices are never included by the server. */
export function PublicProfilePage() {
  const handle = useParams().handle ?? '';
  const { user } = useAuth();
  const [data, setData] = useState<PublicCollection | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setData(null);
    setError(null);
    api.getPublicCollection(handle).then(setData, (e: Error) => setError(e.message));
  }, [handle]);

  useEffect(() => {
    if (data) document.title = `${data.name}’s collection · PG23`;
    return () => {
      document.title = 'PG23 Jersey Collection';
    };
  }, [data]);

  if (error) {
    return (
      <ErrorState
        message={error}
        action={
          <Link to="/members" className="btn-ghost">
            <Users size={16} /> Browse members
          </Link>
        }
      />
    );
  }
  if (!data) return <LoadingGrid />;

  const stats = collectionStats(data.jerseys);
  const isMe = user?.handle === data.handle;
  const since = new Date(data.memberSince.replace(' ', 'T') + 'Z').toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  const copy = async () => {
    await navigator.clipboard.writeText(location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-8">
      <section className="card overflow-hidden">
        <ProfileCover coverUrl={data.coverUrl} jerseys={data.jerseys} />
        <div className="relative flex flex-col gap-5 px-6 pb-6 pt-16 sm:flex-row sm:items-end sm:px-8 sm:pl-40 sm:pt-5">
          <Avatar
            user={data}
            className="absolute -top-12 left-6 h-24 w-24 rounded-3xl border-4 border-ink-850 text-3xl shadow-xl sm:left-8"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-pitch-400">Kit room</p>
            <h1 className="display mt-1 truncate text-4xl leading-none sm:text-5xl">{data.name}</h1>
            {data.bio && <p className="mt-2 max-w-2xl text-ink-300">{data.bio}</p>}
            <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-400">
              <CalendarDays size={13} /> Collecting here since {since}
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button className="btn-ghost" onClick={copy}>
              {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? 'Copied' : 'Share'}
            </button>
            {isMe && (
              <Link to="/profile" className="btn-ghost">
                <Pencil size={16} /> Edit
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          [stats.total, 'Jerseys'],
          [stats.clubs, 'Clubs'],
          [stats.signed, 'Signed'],
          [stats.span, 'Seasons'],
        ].map(([value, label]) => (
          <div key={label} className="card px-5 py-4">
            <div className="display text-3xl text-ink-100">{value}</div>
            <div className="text-xs font-medium uppercase tracking-wider text-ink-400">{label}</div>
          </div>
        ))}
      </div>

      {data.jerseys.length === 0 ? (
        <EmptyState title="No shirts yet" text={`${data.name} hasn’t added any jerseys so far.`} />
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {data.jerseys.map((j, i) => (
            <JerseyCard key={j.id} jersey={j} index={i} />
          ))}
        </div>
      )}
    </div>
  );
}
