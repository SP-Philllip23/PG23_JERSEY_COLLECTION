import type { Jersey } from '../lib/types';
import { JerseyArt } from './JerseyArt';

/** Shows the jersey's cover photo, or a drawn shirt in its colours if there is no photo. */
export function JerseyImage({ jersey, className = '' }: { jersey: Jersey; className?: string }) {
  const cover = jersey.photos[0];
  if (cover) {
    return (
      <img
        src={cover.url}
        alt={`${jersey.club} ${jersey.season} ${jersey.kitType} shirt`}
        loading="lazy"
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }
  return (
    <div
      className={`flex h-full w-full items-center justify-center ${className}`}
      style={{
        background: `radial-gradient(circle at 50% 35%, ${jersey.primaryColor}33, transparent 70%)`,
      }}
    >
      <JerseyArt
        primary={jersey.primaryColor}
        secondary={jersey.secondaryColor}
        name={jersey.playerName}
        number={jersey.playerNumber}
        className="h-4/5 w-4/5"
      />
    </div>
  );
}
