import { PenLine, Star } from 'lucide-react';
import { Link } from 'react-router';
import { playerLine } from '../lib/format';
import type { Jersey } from '../lib/types';
import { JerseyImage } from './JerseyImage';
import { LikeButton } from './LikeButton';

export function JerseyCard({ jersey, index }: { jersey: Jersey; index: number }) {
  const player = playerLine(jersey);
  return (
    <Link
      to={`/jerseys/${jersey.id}`}
      className="card group block animate-rise overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-fg/15 hover:shadow-2xl hover:shadow-black/40"
      style={{ animationDelay: `${Math.min(index, 12) * 30}ms` }}
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-ink-950/50">
        <div className="h-full w-full transition duration-500 group-hover:scale-[1.04]">
          <JerseyImage jersey={jersey} />
        </div>
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{
            background: `linear-gradient(90deg, ${jersey.primaryColor}, ${jersey.secondaryColor})`,
          }}
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="chip border-black/20 bg-ink-950/70 text-ink-100 backdrop-blur">
            {jersey.kitType}
          </span>
          {jersey.signed && (
            <span className="chip border-gold-400/30 bg-ink-950/70 text-gold-400 backdrop-blur">
              <PenLine size={11} /> Signed
            </span>
          )}
        </div>
        {jersey.favorite && (
          <Star
            size={18}
            className="absolute right-3 top-3 fill-gold-400 text-gold-400 drop-shadow"
            aria-label="Favourite"
          />
        )}
        {jersey.isSample && (
          <span className="chip absolute bottom-3 left-3 border-fg/10 bg-ink-950/70 backdrop-blur">
            Sample
          </span>
        )}
        {!jersey.isSample && <LikeButton jersey={jersey} />}
      </div>
      <div className="p-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="display truncate text-lg leading-tight">{jersey.club}</h3>
          <span className="shrink-0 text-sm font-semibold text-pitch-400">{jersey.season}</span>
        </div>
        <p className="mt-0.5 truncate text-sm text-ink-400">
          {player ?? jersey.league ?? jersey.version}
        </p>
        <div className="mt-3 flex items-center gap-2 text-xs text-ink-400">
          <span>{jersey.version}</span>
          <span className="h-1 w-1 rounded-full bg-ink-600" />
          <span className="truncate">{jersey.condition}</span>
        </div>
      </div>
    </Link>
  );
}
