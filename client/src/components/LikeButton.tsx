import { Heart } from 'lucide-react';
import { useState, type MouseEvent } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { Jersey } from '../lib/types';

/**
 * A heart with the number of likes. Members can like other people's shirts; on your own
 * shirts it just shows the count. Logged-out visitors are sent to log in.
 */
export function LikeButton({ jersey, variant = 'card' }: { jersey: Jersey; variant?: 'card' | 'full' }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [state, setState] = useState({ likes: jersey.likes ?? 0, liked: !!jersey.likedByMe });
  const [busy, setBusy] = useState(false);
  const own = !!user && jersey.userId === user.id;

  // Your own shirt: only worth showing once someone has liked it.
  if (own && variant === 'card' && state.likes === 0) return null;

  const toggle = async (e: MouseEvent) => {
    e.preventDefault(); // the card around it is a link
    e.stopPropagation();
    if (own || busy) return;
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    const before = state;
    const liked = !state.liked;
    setState({ liked, likes: state.likes + (liked ? 1 : -1) }); // show it straight away
    setBusy(true);
    try {
      const r = await api.setLike(jersey.id, liked);
      setState({ liked: r.likedByMe, likes: r.likes });
    } catch {
      setState(before);
    } finally {
      setBusy(false);
    }
  };

  const label = own
    ? `${state.likes} ${state.likes === 1 ? 'like' : 'likes'}`
    : state.liked
      ? `Unlike (${state.likes} ${state.likes === 1 ? 'like' : 'likes'})`
      : `Like (${state.likes} ${state.likes === 1 ? 'like' : 'likes'})`;
  const heart = (
    <Heart
      size={variant === 'card' ? 15 : 16}
      className={state.liked ? 'fill-[#e4252b] text-[#e4252b]' : ''}
      aria-hidden
    />
  );

  if (variant === 'card') {
    return (
      <button
        type="button"
        onClick={toggle}
        disabled={own}
        aria-pressed={own ? undefined : state.liked}
        aria-label={label}
        title={own ? label : undefined}
        className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full border border-black/20 bg-ink-950/70 px-2.5 py-1 text-xs font-semibold text-ink-100 backdrop-blur transition hover:bg-ink-950 disabled:cursor-default"
      >
        {heart}
        {state.likes > 0 && state.likes}
      </button>
    );
  }
  if (own) {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm text-ink-400">
        {heart} {label}
      </span>
    );
  }
  return (
    <button
      type="button"
      className="btn-ghost"
      onClick={toggle}
      aria-pressed={state.liked}
      aria-label={label}
    >
      {heart}
      {state.liked ? 'Liked' : 'Like'}
      {state.likes > 0 && <span className="text-ink-400">· {state.likes}</span>}
    </button>
  );
}
