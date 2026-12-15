import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

export interface ComboOption {
  value: string;
  /** Small grey text after the value, such as a league's country. */
  detail?: string;
  group?: string;
}

/**
 * A text box with a dropdown of suggestions. Pick one, or just type something that
 * isn't in the list.
 */
export function Combobox({
  value,
  onChange,
  options,
  maxLength,
  placeholder,
  footer,
}: {
  value: string;
  onChange: (value: string) => void;
  options: ComboOption[];
  maxLength?: number;
  placeholder?: string;
  /** Shown at the bottom of the list, for example "Not listed? Just type it." */
  footer?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  /** Only filter once the person types, so opening the list always shows everything. */
  const [typed, setTyped] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const query = value.trim().toLowerCase();
  const shown =
    typed && query
      ? options.filter(
          (o) =>
            o.value.toLowerCase().includes(query) || o.detail?.toLowerCase().includes(query),
        )
      : options;

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);

  const show = () => {
    setTyped(false);
    setActive(-1);
    setOpen(true);
  };
  const choose = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  return (
    <div ref={box} className="relative">
      <input
        ref={input}
        className="field pr-10"
        role="combobox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
        autoComplete="off"
        maxLength={maxLength}
        placeholder={placeholder}
        value={value}
        onFocus={show}
        onClick={() => !open && show()}
        onChange={(e) => {
          onChange(e.target.value);
          setTyped(true);
          setActive(-1);
          setOpen(true);
        }}
        onBlur={(e) => {
          if (!box.current?.contains(e.relatedTarget as Node)) setOpen(false);
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            if (!open) return show();
            const step = e.key === 'ArrowDown' ? 1 : -1;
            setActive((i) => (shown.length ? (i + step + shown.length) % shown.length : -1));
          } else if (e.key === 'Enter' && open && active >= 0 && shown[active]) {
            e.preventDefault(); // pick the option instead of saving the form
            choose(shown[active].value);
          } else if (e.key === 'Escape' && open) {
            e.preventDefault();
            setOpen(false);
          } else if (e.key === 'Tab') {
            setOpen(false);
          }
        }}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-ink-400 hover:text-ink-100"
        onClick={() => {
          if (open) setOpen(false);
          else {
            show();
            input.current?.focus();
          }
        }}
      >
        <ChevronDown size={16} className={`transition ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (shown.length > 0 || footer) && (
        <ul
          id={`${id}-list`}
          role="listbox"
          className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-72 overflow-auto rounded-xl border border-fg/10 bg-ink-850 p-1 shadow-2xl shadow-black/30"
        >
          {shown.map((o, i) => {
            const heading = o.group && o.group !== shown[i - 1]?.group ? o.group : null;
            const selected = o.value === value;
            return (
              <li key={`${o.group}-${o.value}`} role="presentation">
                {heading && (
                  <div className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-ink-400">
                    {heading}
                  </div>
                )}
                <div
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={selected}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm ${
                    i === active ? 'bg-fg/[0.08]' : 'hover:bg-fg/[0.05]'
                  }`}
                  onPointerDown={(e) => e.preventDefault()} // keep focus in the box
                  onClick={(e) => {
                    e.preventDefault(); // a surrounding <label> would reopen the list
                    choose(o.value);
                  }}
                  onPointerEnter={() => setActive(i)}
                >
                  <span className="flex-1 text-ink-100">
                    {o.value}
                    {o.detail && <span className="ml-2 text-xs text-ink-400">{o.detail}</span>}
                  </span>
                  {selected && <Check size={15} className="text-pitch-400" />}
                </div>
              </li>
            );
          })}
          {footer && (
            <li role="presentation" className="px-3 py-2 text-xs text-ink-400">
              {shown.length === 0 && value.trim() ? `“${value.trim()}” will be saved as typed.` : footer}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
