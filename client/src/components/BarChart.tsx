import { Table2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import type { Bar } from '../lib/stats';

type Props = {
  title: string;
  subtitle?: string;
  bars: Bar[];
  /** Horizontal bars suit named categories; vertical columns suit time (decades, years). */
  orientation?: 'horizontal' | 'vertical';
  format?: (value: number) => string;
  /** Word for the tooltip, e.g. "shirts". */
  unit?: string;
  /** Makes each bar a link, e.g. to the collection filtered by that club. */
  linkFor?: (bar: Bar) => string | null;
  empty?: string;
};

const plain = (v: number) => v.toLocaleString();
/** "1 shirt", "2 shirts". */
const unitFor = (unit: string | undefined, v: number) =>
  unit ? ` ${v === 1 && unit.endsWith('s') ? unit.slice(0, -1) : unit}` : '';

/**
 * A single-series bar chart: one hue, thin bars with a 4px rounded data end and a square
 * baseline, every value labelled, a tooltip on hover and focus, and a table view.
 */
export function BarChart({
  title,
  subtitle,
  bars,
  orientation = 'horizontal',
  format = plain,
  unit,
  linkFor,
  empty = 'Nothing to show yet.',
}: Props) {
  const [active, setActive] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const max = Math.max(0, ...bars.map((b) => b.value));
  const total = bars.reduce((n, b) => n + b.value, 0);
  const share = (v: number) => (total ? `${Math.round((v / total) * 100)}%` : '');

  const tooltip = (b: Bar) => (
    <span
      role="tooltip"
      className="pointer-events-none absolute z-10 whitespace-nowrap rounded-lg border border-fg/10 bg-ink-850 px-3 py-2 text-xs shadow-xl"
    >
      <span className="block text-sm font-semibold text-ink-100">
        {format(b.value)}
        {unitFor(unit, b.value)}
        <span className="ml-1.5 font-normal text-ink-400">{share(b.value)}</span>
      </span>
      <span className="block text-ink-400">{b.label}</span>
    </span>
  );

  // Each bar is focusable (a link if it leads somewhere), so the tooltip works by keyboard too.
  const hit = (b: Bar, i: number, className: string, children: ReactNode) => {
    const props = {
      className: `${className} outline-none focus-visible:ring-2 focus-visible:ring-pitch-500/60 rounded-md`,
      onPointerEnter: () => setActive(i),
      onPointerLeave: () => setActive(null),
      onFocus: () => setActive(i),
      onBlur: () => setActive(null),
      'aria-label': `${b.label}: ${format(b.value)}${unitFor(unit, b.value)}`,
    };
    const to = linkFor?.(b);
    return to ? (
      <Link key={b.label} to={to} {...props}>
        {children}
      </Link>
    ) : (
      <div key={b.label} tabIndex={0} {...props}>
        {children}
      </div>
    );
  };

  return (
    <section className="card flex flex-col p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="display text-2xl leading-tight">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-ink-400">{subtitle}</p>}
        </div>
        {bars.length > 0 && (
          <button
            className={`shrink-0 rounded-lg p-2 text-ink-400 transition hover:bg-fg/[0.06] hover:text-ink-100 ${
              showTable ? 'bg-fg/[0.06] text-ink-100' : ''
            }`}
            onClick={() => setShowTable((s) => !s)}
            aria-pressed={showTable}
            title={showTable ? 'Show chart' : 'View as table'}
            aria-label={showTable ? 'Show chart' : 'View as table'}
          >
            <Table2 size={16} />
          </button>
        )}
      </div>

      <div className="mt-5 flex-1">
        {bars.length === 0 ? (
          <p className="flex h-full min-h-32 items-center justify-center text-center text-sm text-ink-400">
            {empty}
          </p>
        ) : showTable ? (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-fg/10 text-left text-xs uppercase tracking-wider text-ink-400">
                <th className="py-2 font-semibold">Name</th>
                <th className="py-2 text-right font-semibold">Value</th>
                <th className="py-2 text-right font-semibold">Share</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {bars.map((b) => (
                <tr key={b.label} className="border-b border-fg/[0.06] last:border-0">
                  <td className="py-2 text-ink-300">{b.label}</td>
                  <td className="py-2 text-right font-medium text-ink-100">{format(b.value)}</td>
                  <td className="py-2 text-right text-ink-400">{share(b.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : orientation === 'horizontal' ? (
          <div className="space-y-2.5">
            {bars.map((b, i) =>
              hit(
                b,
                i,
                'group relative grid grid-cols-[7.5rem_1fr] items-center gap-3 sm:grid-cols-[9rem_1fr]',
                <>
                  <span className="truncate text-sm text-ink-300" title={b.label}>
                    {b.label}
                  </span>
                  <span className="relative flex h-6 items-center gap-2">
                    {b.value > 0 && (
                      <span
                        className={`h-5 rounded-r-[4px] bg-chart transition ${active === i ? 'brightness-110' : ''}`}
                        style={{ width: `calc((100% - 3rem) * ${b.value / max})`, minWidth: 2 }}
                      />
                    )}
                    <span className="text-sm font-medium tabular-nums text-ink-100">{format(b.value)}</span>
                    {active === i && <span className="absolute -top-14 left-0">{tooltip(b)}</span>}
                  </span>
                </>,
              ),
            )}
          </div>
        ) : (
          <div className="flex h-56 items-end gap-1 border-b border-fg/10 pt-6">
            {bars.map((b, i) =>
              hit(
                b,
                i,
                'group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end',
                <>
                  <span className="mb-1 text-xs font-medium tabular-nums text-ink-100">
                    {b.value > 0 ? format(b.value) : ''}
                  </span>
                  {b.value > 0 && (
                    <span
                      className={`w-full max-w-6 rounded-t-[4px] bg-chart transition ${active === i ? 'brightness-110' : ''}`}
                      style={{ height: `calc((100% - 1.5rem) * ${b.value / max})`, minHeight: 2 }}
                    />
                  )}
                  {active === i && (
                    <span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2">{tooltip(b)}</span>
                  )}
                </>,
              ),
            )}
          </div>
        )}
        {!showTable && orientation === 'vertical' && bars.length > 0 && (
          <div className="mt-2 flex gap-1" aria-hidden="true">
            {bars.map((b) => (
              <span key={b.label} className="min-w-0 flex-1 truncate text-center text-xs text-ink-400">
                {b.label}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
