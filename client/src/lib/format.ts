import type { Jersey } from './types';

export function jerseyTitle(j: Jersey) {
  return `${j.club} ${j.season} ${j.kitType}`;
}

export function playerLine(j: Jersey) {
  if (j.playerName && j.playerNumber) return `${j.playerName} #${j.playerNumber}`;
  return j.playerName ?? (j.playerNumber ? `#${j.playerNumber}` : null);
}

export function formatDate(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso.length === 10 ? iso + 'T00:00:00' : iso.replace(' ', 'T') + 'Z');
  return isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatMoney(n: number | null) {
  if (n == null) return null;
  return n.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

/** Sort key for seasons like "1998/99", "2024/25" or "2022". */
export function seasonYear(season: string) {
  const m = season.match(/\d{4}/);
  return m ? Number(m[0]) : 0;
}

/** Headline numbers for a set of jerseys: count, clubs, signed shirts and the span of seasons. */
export function collectionStats(jerseys: Jersey[]) {
  const years = jerseys.map((j) => seasonYear(j.season)).filter(Boolean);
  const [from, to] = years.length ? [Math.min(...years), Math.max(...years)] : [0, 0];
  return {
    total: jerseys.length,
    clubs: new Set(jerseys.map((j) => j.club)).size,
    signed: jerseys.filter((j) => j.signed).length,
    span: !years.length ? '—' : from === to ? String(from) : `${from}–${to}`,
  };
}

/** "Cristiano Ronaldo" → "CR", "Ronaldo" → "R". */
export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return (
    (parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')
  ).toUpperCase();
}

type ShirtKey = { club: string; season: string | null; kitType: string };

/** Club, season and kit compared loosely: "Man Utd 2007/08" and "man utd 2007 / 08" match. */
const shirtKey = (s: ShirtKey) =>
  [s.club, s.season ?? '', s.kitType].map((v) => v.toLowerCase().replace(/\s+/g, '')).join('|');

/** Items in `list` that look like the same shirt as `shirt` (needs a club and a season). */
export function findSameShirt<T extends ShirtKey & { id: number }>(
  shirt: ShirtKey,
  list: T[],
  exceptId?: number | null,
): T[] {
  if (!shirt.club.trim() || !shirt.season?.trim()) return [];
  const key = shirtKey(shirt);
  return list.filter((item) => item.id !== exceptId && shirtKey(item) === key);
}
