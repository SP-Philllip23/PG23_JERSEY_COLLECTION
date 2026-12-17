import { useMemo, type ReactNode } from 'react';
import type { Jersey } from '../lib/types';

/** How many shirts the strip shows at most. */
const STRIP_MAX = 9;

/** Shirts with a photo for the cover strip: favourites first, then newest first. */
export function stripShirts(jerseys: Jersey[], max = STRIP_MAX): Jersey[] {
  return jerseys
    .filter((j) => j.photos.length > 0)
    .map((j, i) => ({ j, i }))
    .sort(
      (a, b) =>
        Number(b.j.favorite) - Number(a.j.favorite) ||
        b.j.createdAt.localeCompare(a.j.createdAt) ||
        a.i - b.i,
    )
    .slice(0, max)
    .map(({ j }) => j);
}

/**
 * The wide band across the top of a profile: the member's own cover picture if they
 * uploaded one, otherwise a strip of their shirt photos over the club-red background.
 */
export function ProfileCover({
  coverUrl,
  jerseys,
  children,
}: {
  coverUrl: string | null;
  jerseys: Jersey[];
  /** Buttons laid over the cover (e.g. "Change cover"). */
  children?: ReactNode;
}) {
  const shirts = useMemo(() => stripShirts(jerseys), [jerseys]);

  return (
    <div className="relative h-32 overflow-hidden bg-gradient-to-r from-[#7a0f14] via-[#a3141b] to-[#3a0b10] sm:h-44">
      {coverUrl ? (
        <img src={coverUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        shirts.length > 0 && (
          <div
            aria-hidden
            className="absolute inset-y-0 right-0 flex flex-row-reverse items-center gap-3 pl-36 pr-5 sm:gap-4 sm:pl-48"
          >
            {shirts.map((j, i) => (
              <img
                key={j.id}
                src={j.photos[0].url}
                alt=""
                loading="lazy"
                className="h-24 w-[4.5rem] shrink-0 rounded-lg bg-white object-cover shadow-lg ring-2 ring-white/25 sm:h-32 sm:w-24"
                style={{ transform: `rotate(${i % 2 ? 4 : -4}deg) translateY(${i % 2 ? 6 : -4}px)` }}
              />
            ))}
          </div>
        )
      )}
      {/* Keeps the left side (behind the profile picture) and the buttons readable. */}
      {!coverUrl && shirts.length > 0 && (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#7a0f14] from-10% to-transparent to-45%" />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/15 via-transparent to-black/10" />
      {children}
    </div>
  );
}
