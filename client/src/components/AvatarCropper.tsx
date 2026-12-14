import { Move, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

const STAGE = 300; // size of the editing area, in CSS pixels
const CROP = 240; // size of the crop frame inside it
const MAX_ZOOM = 4;
const OUTPUT = 512; // saved picture is at most this many pixels square

type Offset = { x: number; y: number };
/** Zoom plus where the photo's centre sits relative to the frame's centre. */
type View = Offset & { zoom: number };
const START: View = { zoom: 1, x: 0, y: 0 };

/**
 * A dialog to position and zoom a photo inside a square frame. What is inside the frame is
 * exactly what gets saved, as a square JPEG.
 */
export function AvatarCropper({ image, onCancel, onConfirm }: {
  image: ImageBitmap;
  onCancel: () => void;
  onConfirm: (blob: Blob) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<View>(START);
  const { zoom } = view;
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; zoom: number } | null>(null);

  // At zoom 1 the photo's shorter side exactly fills the crop frame.
  const base = CROP / Math.min(image.width, image.height);
  const scale = base * zoom;

  /** Keeps the photo covering the whole frame, so the saved picture has no empty edges. */
  const clamp = useCallback(
    (v: View): View => {
      const zoom = Math.min(MAX_ZOOM, Math.max(1, v.zoom));
      const s = base * zoom;
      const maxX = Math.max(0, (image.width * s - CROP) / 2);
      const maxY = Math.max(0, (image.height * s - CROP) / 2);
      return {
        zoom,
        x: Math.min(maxX, Math.max(-maxX, v.x)),
        y: Math.min(maxY, Math.max(-maxY, v.y)),
      };
    },
    [base, image],
  );

  /** Zooms to `next` (or a function of the current zoom), keeping the frame's centre point put. */
  const zoomTo = useCallback(
    (next: number | ((zoom: number) => number)) =>
      setView((v) => {
        const z = Math.min(MAX_ZOOM, Math.max(1, typeof next === 'function' ? next(v.zoom) : next));
        return clamp({ zoom: z, x: (v.x * z) / v.zoom, y: (v.y * z) / v.zoom });
      }),
    [clamp],
  );

  const moveBy = (dx: number, dy: number) => setView((v) => clamp({ ...v, x: v.x + dx, y: v.y + dy }));

  // Draw the photo, then dim everything outside the frame.
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const dpr = window.devicePixelRatio || 1;
    el.width = el.height = STAGE * dpr;
    const ctx = el.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, STAGE, STAGE);
    const w = image.width * scale;
    const h = image.height * scale;
    ctx.drawImage(image, STAGE / 2 + view.x - w / 2, STAGE / 2 + view.y - h / 2, w, h);

    const edge = (STAGE - CROP) / 2;
    ctx.beginPath();
    ctx.rect(0, 0, STAGE, STAGE);
    ctx.roundRect(edge, edge, CROP, CROP, 20);
    ctx.fillStyle = 'rgba(7, 9, 14, 0.68)';
    ctx.fill('evenodd');

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(edge, edge, CROP, CROP, 20);
    ctx.stroke();

    if (dragging) {
      // Rule-of-thirds guides while moving the photo.
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (const t of [1 / 3, 2 / 3]) {
        ctx.moveTo(edge + CROP * t, edge);
        ctx.lineTo(edge + CROP * t, edge + CROP);
        ctx.moveTo(edge, edge + CROP * t);
        ctx.lineTo(edge + CROP, edge + CROP * t);
      }
      ctx.stroke();
    }
  }, [image, scale, view, dragging]);

  // Close on Escape, and stop the page behind from scrolling.
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [onCancel]);

  // Mouse wheel zoom (a non-passive listener, so the page doesn't scroll as well).
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomTo((z) => z * Math.exp(-e.deltaY * 0.0015));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomTo]);

  const distance = () => {
    const [a, b] = [...pointers.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  const onPointerDown = (e: PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    setDragging(true);
    if (pointers.current.size === 2) pinch.current = { distance: distance(), zoom };
  };

  const onPointerMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      zoomTo((pinch.current.zoom * distance()) / pinch.current.distance);
    } else if (pointers.current.size === 1) {
      // The canvas may be drawn smaller than STAGE on narrow screens: convert to stage pixels.
      const ratio = STAGE / e.currentTarget.getBoundingClientRect().width;
      moveBy((e.clientX - prev.x) * ratio, (e.clientY - prev.y) * ratio);
    }
  };

  const onPointerUp = (e: PointerEvent<HTMLCanvasElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (pointers.current.size === 0) setDragging(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLCanvasElement>) => {
    const step = e.shiftKey ? 30 : 8;
    const moves: Record<string, Offset> = {
      ArrowLeft: { x: step, y: 0 },
      ArrowRight: { x: -step, y: 0 },
      ArrowUp: { x: 0, y: step },
      ArrowDown: { x: 0, y: -step },
    };
    if (moves[e.key]) {
      e.preventDefault();
      moveBy(moves[e.key].x, moves[e.key].y);
    } else if (e.key === '+' || e.key === '=') {
      zoomTo((z) => z * 1.1);
    } else if (e.key === '-' || e.key === '_') {
      zoomTo((z) => z / 1.1);
    }
  };

  const save = () => {
    setSaving(true);
    // The part of the original photo that sits inside the frame.
    const side = CROP / scale;
    const sx = image.width / 2 - view.x / scale - side / 2;
    const sy = image.height / 2 - view.y / scale - side / 2;
    const out = Math.round(Math.min(OUTPUT, side));
    const c = document.createElement('canvas');
    c.width = c.height = out;
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(image, sx, sy, side, side, 0, 0, out, out);
    c.toBlob(
      (blob) => {
        if (blob) onConfirm(blob);
        else setSaving(false);
      },
      'image/jpeg',
      0.9,
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onPointerDown={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cropper-title"
        className="card animate-rise w-full max-w-sm !bg-ink-850 p-5 shadow-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="cropper-title" className="display text-2xl">
              Position your photo
            </h2>
            <p className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-400">
              <Move size={14} /> Drag to move, scroll or pinch to zoom
            </p>
          </div>
          <button
            className="rounded-lg p-1.5 text-ink-400 hover:bg-fg/[0.06] hover:text-ink-100"
            onClick={onCancel}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <canvas
          ref={canvas}
          tabIndex={0}
          aria-label="Photo crop area. Use the arrow keys to move the photo and plus or minus to zoom."
          className={`mx-auto mt-5 block aspect-square w-full max-w-[300px] touch-none select-none rounded-2xl ${
            dragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={onKeyDown}
        />

        <div className="mt-5 flex items-center gap-3">
          <button
            className="rounded-lg p-1.5 text-ink-400 hover:text-ink-100 disabled:opacity-40"
            onClick={() => zoomTo((z) => z / 1.2)}
            disabled={zoom <= 1}
            aria-label="Zoom out"
          >
            <ZoomOut size={18} />
          </button>
          <input
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            onChange={(e) => zoomTo(Number(e.target.value))}
            className="flex-1 accent-pitch-500"
            aria-label="Zoom"
          />
          <button
            className="rounded-lg p-1.5 text-ink-400 hover:text-ink-100 disabled:opacity-40"
            onClick={() => zoomTo((z) => z * 1.2)}
            disabled={zoom >= MAX_ZOOM}
            aria-label="Zoom in"
          >
            <ZoomIn size={18} />
          </button>
        </div>

        <div className="mt-6 flex items-center gap-2">
          <button
            className="btn-ghost !px-3"
            onClick={() => setView(START)}
            title="Reset position and zoom"
          >
            <RotateCcw size={15} /> Reset
          </button>
          <div className="ml-auto flex gap-2">
            <button className="btn-ghost" onClick={onCancel}>
              Cancel
            </button>
            <button className="btn-primary" onClick={save} disabled={saving} autoFocus>
              {saving ? 'Saving…' : 'Save photo'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
