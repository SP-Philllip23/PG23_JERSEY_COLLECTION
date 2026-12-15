import { seasonYear } from './format';
import { groupPlayers } from './players';
import type { Jersey } from './types';

export type Bar = { label: string; value: number };

/**
 * Counts shirts per value. Differences in capitals and spaces don't split a group
 * ("adidas" and "Adidas " are one bar), which is labelled with its most used spelling.
 */
function countBy(jerseys: Jersey[], key: (j: Jersey) => string | null): Bar[] {
  const groups = new Map<string, Map<string, number>>();
  for (const j of jerseys) {
    const label = key(j)?.trim().replace(/\s+/g, ' ');
    if (!label) continue;
    const id = label.toLowerCase();
    const spellings = groups.get(id) ?? new Map<string, number>();
    spellings.set(label, (spellings.get(label) ?? 0) + 1);
    groups.set(id, spellings);
  }
  const capitals = (n: string) => (n.match(/\p{Lu}/gu) ?? []).length;
  return [...groups.values()].map((spellings) => {
    const sorted = [...spellings].sort(
      (a, b) => b[1] - a[1] || capitals(b[0]) - capitals(a[0]) || a[0].localeCompare(b[0]),
    );
    return { label: sorted[0][0], value: sorted.reduce((n, [, c]) => n + c, 0) };
  });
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
    players: topWithOther(
      groupPlayers(jerseys).map((p) => ({ label: p.name, value: p.jerseys.length })),
      8,
    ),
    leagues: topWithOther(countBy(jerseys, (j) => j.league), 8),
    makers: topWithOther(countBy(jerseys, (j) => j.brand), 8),
    sponsors: topWithOther(countBy(jerseys, (j) => j.sponsor), 8),
    /** How many shirts have each detail filled in, to say how complete a chart is. */
    filled: {
      players: jerseys.filter((j) => j.playerName?.trim()).length,
      leagues: jerseys.filter((j) => j.league?.trim()).length,
      makers: jerseys.filter((j) => j.brand?.trim()).length,
      sponsors: jerseys.filter((j) => j.sponsor?.trim()).length,
    },
    spending: spendingByYear(jerseys),
    oldest: pick(dated, (a, b) => seasonYear(a.season) < seasonYear(b.season)),
    newestSeason: pick(dated, (a, b) => seasonYear(a.season) > seasonYear(b.season)),
    priciest: pick(priced, (a, b) => (a.pricePaid ?? 0) > (b.pricePaid ?? 0)),
    latestAdded: pick(jerseys, (a, b) => a.id > b.id),
  };
}
