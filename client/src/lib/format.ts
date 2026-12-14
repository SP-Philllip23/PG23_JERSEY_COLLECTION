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
