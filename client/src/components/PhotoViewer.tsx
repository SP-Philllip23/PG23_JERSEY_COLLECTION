import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import type { Photo } from '../lib/types';

const MAX_ZOOM = 5;
const DOUBLE_TAP_ZOOM = 2.5;

type View = { s: number; x: number; y: number };
type Point = { x: number; y: number };
const FIT: View = { s: 1, x: 0, y: 0 };

/**
 * Full-screen photos. Zoom with the mouse wheel, a pinch, a double-click or double-tap, or
 * the + and − buttons; drag to look around when zoomed in. Swipe, the arrows or the arrow
 * keys go to the next photo, and Esc closes it.
 */
export function PhotoViewer({
  photos,
  index,
  alt,
  onIndex,
  onClose,
}: {
  photos: Photo[];
  index: number;
  alt: string;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const [view, setViewState] = useState<View>(FIT);
  const viewRef = useRef<View>(FIT);
  /** Smooth movement for button and double-tap zooms, but not while a finger is moving it. */
  const [animate, setAnimate] = useState(false);
  /** How far a swipe has moved the photo sideways (only when not zoomed in). */
  const [swipe, setSwipe] = useState(0);

  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<
    | { kind: 'pan'; start: Point; view: View; time: number; moved: number }
    | { kind: 'pinch'; dist: number; mid: Point; view: View }
    | null
  >(null);
  const lastTap = useRef<{ time: number; at: Point } | null>(null);

  const photo = photos[index];
  const many = photos.length > 1;

  /** Keeps the photo from being dragged off screen. */
  const clamp = useCallback((v: View): View => {
    const el = img.current;
    const box = stage.current?.getBoundingClientRect();
    if (!el || !box || v.s <= 1) return FIT;
    const maxX = Math.max(0, (el.offsetWidth * v.s - box.width) / 2);
    const maxY = Math.max(0, (el.offsetHeight * v.s - box.height) / 2);
    return {
      s: Math.min(v.s, MAX_ZOOM),
      x: Math.max(-maxX, Math.min(maxX, v.x)),
      y: Math.max(-maxY, Math.min(maxY, v.y)),
    };
  }, []);

  const setView = useCallback(
    (v: View) => {
      const next = clamp(v);
      viewRef.current = next;
      setViewState(next);
    },
    [clamp],
  );

  /** Point on screen → position relative to the middle of the stage. */
  const fromCentre = (clientX: number, clientY: number): Point => {
    const box = stage.current!.getBoundingClientRect();
    return { x: clientX - box.left - box.width / 2, y: clientY - box.top - box.height / 2 };
  };

  /** Zooms to scale s, keeping the spot under point p where it is. */
  const zoomedAt = (from: View, s: number, p: Point): View => {
    const scale = Math.max(1, Math.min(MAX_ZOOM, s));
    const k = scale / from.s;
    return { s: scale, x: p.x - (p.x - from.x) * k, y: p.y - (p.y - from.y) * k };
  };

  const zoomBy = useCallback(
    (factor: number) => {
      setAnimate(true);
      setView(zoomedAt(viewRef.current, viewRef.current.s * factor, { x: 0, y: 0 }));
    },
    [setView],
  );

  const go = useCallback(
    (step: number) => {
      if (!many) return;
      onIndex((index + step + photos.length) % photos.length);
    },
    [many, index, photos.length, onIndex],
  );

  // A new photo, or a resized window, starts fitted to the screen.
  useEffect(() => {
    setAnimate(false);
    setView(FIT);
  }, [index, setView]);
  useEffect(() => {
    const reset = () => setView(FIT);
    window.addEventListener('resize', reset);
    return () => window.removeEventListener('resize', reset);
  }, [setView]);

  // Keyboard, focus and page scrolling.
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeBtn.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === '+' || e.key === '=') zoomBy(1.5);
      else if (e.key === '-') zoomBy(1 / 1.5);
      else if (e.key === '0') {
        setAnimate(true);
        setView(FIT);
      } else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      before?.focus();
    };
  }, [onClose, go, zoomBy, setView]);

  // The wheel listener must not be passive, so the page doesn't scroll instead.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setAnimate(false);
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      setView(zoomedAt(viewRef.current, viewRef.current.s * factor, fromCentre(e.clientX, e.clientY)));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [setView]);

  const startGesture = () => {
    const pts = [...pointers.current.values()];
    if (pts.length >= 2) {
      const [a, b] = pts;
      gesture.current = {
        kind: 'pinch',
        dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        mid: fromCentre((a.x + b.x) / 2, (a.y + b.y) / 2),
        view: viewRef.current,
      };
    } else if (pts.length === 1) {
      gesture.current = { kind: 'pan', start: pts[0], view: viewRef.current, time: Date.now(), moved: 0 };
    } else gesture.current = null;
  };

  const onPointerDown = (e: ReactPointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId); // keep getting moves outside the stage
    } catch {
      // not a real pointer (some test tools); the gesture still works without capture
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setAnimate(false);
    startGesture();
  };

  const onPointerMove = (e: ReactPointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    if (g.kind === 'pinch') {
      const [a, b] = [...pointers.current.values()];
      const mid = fromCentre((a.x + b.x) / 2, (a.y + b.y) / 2);
      const zoomed = zoomedAt(g.view, (g.view.s * Math.hypot(a.x - b.x, a.y - b.y)) / g.dist, g.mid);
      setView({ s: zoomed.s, x: zoomed.x + mid.x - g.mid.x, y: zoomed.y + mid.y - g.mid.y });
      return;
    }
    const dx = e.clientX - g.start.x;
    const dy = e.clientY - g.start.y;
    g.moved = Math.max(g.moved, Math.hypot(dx, dy));
    if (g.view.s > 1) setView({ s: g.view.s, x: g.view.x + dx, y: g.view.y + dy });
    else if (many) setSwipe(dx);
  };

  const onPointerUp = (e: ReactPointerEvent) => {
    if (!pointers.current.delete(e.pointerId)) return;
    const g = gesture.current;
    if (g?.kind === 'pan' && pointers.current.size === 0) {
      const dx = e.clientX - g.start.x;
      if (g.view.s <= 1 && many && Math.abs(dx) > 60 && g.moved < Math.abs(dx) * 1.5) {
        go(dx < 0 ? 1 : -1);
      } else if (g.moved < 10 && Date.now() - g.time < 300) {
        // A tap: two quick taps in the same place zoom in, or back out.
        const prev = lastTap.current;
        const at = { x: e.clientX, y: e.clientY };
        if (prev && Date.now() - prev.time < 320 && Math.hypot(at.x - prev.at.x, at.y - prev.at.y) < 40) {
          lastTap.current = null;
          setAnimate(true);
          const v = viewRef.current;
          setView(v.s > 1 ? FIT : zoomedAt(v, DOUBLE_TAP_ZOOM, fromCentre(at.x, at.y)));
        } else lastTap.current = { time: Date.now(), at };
      }
    }
    setSwipe(0);
    startGesture(); // one finger lifted from a pinch: carry on panning with the other
  };

  const zoomed = view.s > 1.001;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${alt}, photo ${index + 1} of ${photos.length}`}
      className="fixed inset-0 z-[60] flex flex-col bg-black text-white"
    >
      <div className="flex items-center gap-2 px-3 py-2 sm:px-5 sm:py-3">
        <div className="min-w-0 flex-1 truncate text-sm text-white/70">
          {many && (
            <span className="mr-2 font-semibold tabular-nums text-white">
              {index + 1} / {photos.length}
            </span>
          )}
          {alt}
        </div>
        <button
          type="button"
          className="rounded-full p-2 hover:bg-white/10 disabled:opacity-30"
          onClick={() => zoomBy(1 / 1.5)}
          disabled={!zoomed}
          aria-label="Zoom out"
        >
          <ZoomOut size={20} />
        </button>
        <button
          type="button"
          className="w-14 rounded-full py-1 text-center text-xs font-semibold tabular-nums hover:bg-white/10"
          onClick={() => {
            setAnimate(true);
            setView(FIT);
          }}
          title="Fit to screen"
        >
          {Math.round(view.s * 100)}%
        </button>
        <button
          type="button"
          className="rounded-full p-2 hover:bg-white/10 disabled:opacity-30"
          onClick={() => zoomBy(1.5)}
          disabled={view.s >= MAX_ZOOM}
          aria-label="Zoom in"
        >
          <ZoomIn size={20} />
        </button>
        <button
          ref={closeBtn}
          type="button"
          className="ml-1 rounded-full p-2 hover:bg-white/10"
          onClick={onClose}
          aria-label="Close"
        >
          <X size={22} />
        </button>
      </div>

      <div
        ref={stage}
        className={`relative flex min-h-0 flex-1 touch-none select-none items-center justify-center overflow-hidden ${
          zoomed ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
        }`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <img
          ref={img}
          key={photo.id}
          src={photo.url}
          alt={alt}
          draggable={false}
          className={`max-h-full max-w-full object-contain ${animate ? 'transition-transform duration-200 ease-out' : ''}`}
          style={{
            transform: `translate(${view.x + swipe}px, ${view.y}px) scale(${view.s})`,
          }}
        />
        {many && !zoomed && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              className="absolute left-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/10 p-3 hover:bg-white/20 sm:block"
              aria-label="Previous photo"
            >
              <ChevronLeft size={24} />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              className="absolute right-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/10 p-3 hover:bg-white/20 sm:block"
              aria-label="Next photo"
            >
              <ChevronRight size={24} />
            </button>
          </>
        )}
      </div>

      <div className="flex flex-col items-center gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2">
        {many && (
          <div className="flex max-w-full gap-2 overflow-x-auto">
            {photos.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onIndex(i)}
                aria-label={`Photo ${i + 1}`}
                aria-current={i === index}
                className={`h-14 w-11 shrink-0 overflow-hidden rounded-md border-2 transition ${
                  i === index ? 'border-pitch-400' : 'border-transparent opacity-50 hover:opacity-100'
                }`}
              >
                <img src={p.url} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
        <p className="text-center text-xs text-white/50">
          <span className="hidden sm:inline">Scroll or double-click to zoom, drag to look around.</span>
          <span className="sm:hidden">Pinch or double-tap to zoom{many ? ', swipe for the next photo' : ''}.</span>
        </p>
      </div>
    </div>,
    document.body,
  );
}
