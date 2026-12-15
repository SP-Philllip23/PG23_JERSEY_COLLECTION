import { seasonYear } from './format';
import type { Jersey } from './types';

export type Bar = { label: string; value: number };

function countBy(jerseys: Jersey[], key: (j: Jersey) => string | null): Bar[] {
  const counts = new Map<string, number>();
  for (const j of jerseys) {
    const k = key(j);
    if (k) counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return [...counts].map(([label, value]) => ({ label, value }));
}

/** The biggest groups, with everything past `limit` folded into one "Other" bar. */
function topWithOther(bars: Bar[], limit: number): Bar[] {
  const sorted = [...bars].sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  if (sorted.length <= limit) return sorted;
  const rest = sorted.slice(limit - 1).reduce((n, b) => n + b.value, 0);
  return [...sorted.slice(0, limit - 1), { label: 'Other', value: rest }];
}

/** Every decade from the oldest shirt to the newest, including empty ones, so gaps show. */
function byDecade(jerseys: Jersey[]): Bar[] {
  const years = jerseys.map((j) => seasonYear(j.season)).filter(Boolean);
  if (!years.length) return [];
  const first = Math.floor(Math.min(...years) / 10) * 10;
  const last = Math.floor(Math.max(...years) / 10) * 10;
  const bars: Bar[] = [];
  for (let d = first; d <= last; d += 10) {
    bars.push({ label: `${d}s`, value: years.filter((y) => Math.floor(y / 10) * 10 === d).length });
  }
  return bars;
}

/** Money spent per year the shirts were acquired, oldest year first. */
function spendingByYear(jerseys: Jersey[]): Bar[] {
  const totals = new Map<number, number>();
  for (const j of jerseys) {
    if (j.pricePaid == null || !j.acquiredOn) continue;
    const year = Number(j.acquiredOn.slice(0, 4));
    if (year) totals.set(year, (totals.get(year) ?? 0) + j.pricePaid);
  }
  return [...totals]
    .sort((a, b) => a[0] - b[0])
    .map(([year, value]) => ({ label: String(year), value: Math.round(value * 100) / 100 }));
}

const pick = (list: Jersey[], better: (a: Jersey, b: Jersey) => boolean) =>
  list.reduce<Jersey | null>((best, j) => (!best || better(j, best) ? j : best), null);

export function collectionInsights(jerseys: Jersey[]) {
  const dated = jerseys.filter((j) => seasonYear(j.season));
  const priced = jerseys.filter((j) => j.pricePaid != null);
  const valued = jerseys.filter((j) => j.estimatedValue != null);
  // Gain or loss only counts shirts with both a price and a value, so it compares like with like.
  const both = valued.filter((j) => j.pricePaid != null);
  return {
    total: jerseys.length,
    clubs: new Set(jerseys.map((j) => j.club)).size,
    signed: jerseys.filter((j) => j.signed).length,
    spent: priced.reduce((n, j) => n + (j.pricePaid ?? 0), 0),
    pricedCount: priced.length,
    value: valued.reduce((n, j) => n + (j.estimatedValue ?? 0), 0),
    valuedCount: valued.length,
    gain: both.reduce((n, j) => n + (j.estimatedValue ?? 0) - (j.pricePaid ?? 0), 0),
    gainCount: both.length,
    gainPaid: both.reduce((n, j) => n + (j.pricePaid ?? 0), 0),
    mostValuable: pick(valued, (a, b) => (a.estimatedValue ?? 0) > (b.estimatedValue ?? 0)),
    topClubs: topWithOther(countBy(jerseys, (j) => j.club), 8),
    decades: byDecade(jerseys),
    kits: topWithOther(countBy(jerseys, (j) => j.kitType), 8),
    versions: topWithOther(countBy(jerseys, (j) => j.version), 6),
    spending: spendingByYear(jerseys),
    oldest: pick(dated, (a, b) => seasonYear(a.season) < seasonYear(b.season)),
    newestSeason: pick(dated, (a, b) => seasonYear(a.season) > seasonYear(b.season)),
    priciest: pick(priced, (a, b) => (a.pricePaid ?? 0) > (b.pricePaid ?? 0)),
    latestAdded: pick(jerseys, (a, b) => a.id > b.id),
  };
}
