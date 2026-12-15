import { Check, ChevronDown, Palette } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { KIT_COLORS, kitColorName } from '../lib/kitColors';

/** A colour dropdown: common kit colours, or any colour with the custom picker. */
export function ColorField({
  value,
  onChange,
  align = 'left',
}: {
  value: string;
  onChange: (hex: string) => void;
  /** Which edge the list lines up with, so it stays on screen on phones. */
  align?: 'left' | 'right';
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const name = kitColorName(value);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        className="field flex items-center gap-2.5 !py-2 text-left"
        onClick={() => setOpen((o) => !o)}
      >
        <span
          className="h-6 w-6 shrink-0 rounded-md border border-fg/15"
          style={{ background: value }}
        />
        <span className="min-w-0 flex-1 truncate">
          {name ?? <span className="font-mono text-xs uppercase">{value}</span>}
        </span>
        <ChevronDown size={16} className={`shrink-0 text-ink-400 transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          className={`absolute top-full z-30 mt-1.5 w-64 rounded-xl border border-fg/10 bg-ink-850 p-3 shadow-2xl shadow-black/30 ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <div role="listbox" aria-label="Kit colours" className="grid grid-cols-6 gap-2">
            {KIT_COLORS.map((c) => {
              const selected = c.hex === value.toLowerCase();
              return (
                <button
                  key={c.hex}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  title={c.name}
                  aria-label={c.name}
                  className={`flex aspect-square items-center justify-center rounded-lg border border-fg/15 transition hover:scale-110 ${
                    selected ? 'ring-2 ring-pitch-500 ring-offset-2 ring-offset-ink-850' : ''
                  }`}
                  style={{ background: c.hex }}
                  onClick={() => {
                    onChange(c.hex);
                    setOpen(false);
                  }}
                >
                  {selected && (
                    <Check
                      size={14}
                      strokeWidth={3}
                      className={isLight(c.hex) ? 'text-black/70' : 'text-white'}
                    />
                  )}
                </button>
              );
            })}
          </div>
          <label className="mt-3 flex cursor-pointer items-center gap-2 rounded-lg border border-fg/10 px-3 py-2 text-sm text-ink-300 hover:bg-fg/[0.05]">
            <Palette size={15} />
            <span className="flex-1">Custom colour…</span>
            <input
              type="color"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
            />
          </label>
        </div>
      )}
    </div>
  );
}

function isLight(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 160;
}
