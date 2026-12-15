import { seasonYear } from './format';
import type { Jersey } from './types';

export interface PlayerSummary {
  /** The name as it's most often written in the collection. */
  name: string;
  /** Lower-case, trimmed, single-spaced: "ronaldo" and "Ronaldo " are the same player. */
  key: string;
  /** Their shirts, oldest season first (shirts without a year at the end). */
  jerseys: Jersey[];
  clubs: string[];
  /** Teams in the order their shirts come, a return counted again: Sporting → United → Real → United. */
  path: string[];
  numbers: string[];
  firstYear: number | null;
  lastYear: number | null;
  signed: number;
}

export const playerKey = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase();

export const playerPath = (name: string) => `/players/${encodeURIComponent(name.trim())}`;

const bySeason = (a: Jersey, b: Jersey) =>
  (seasonYear(a.season) || 9999) - (seasonYear(b.season) || 9999) ||
  a.season.localeCompare(b.season) ||
  a.kitType.localeCompare(b.kitType);

/** Groups shirts by the player printed on them. Most shirts first, then by name. */
export function groupPlayers(jerseys: Jersey[]): PlayerSummary[] {
  const groups = new Map<string, Jersey[]>();
  for (const j of jerseys) {
    if (!j.playerName?.trim()) continue;
    const key = playerKey(j.playerName);
    groups.set(key, [...(groups.get(key) ?? []), j]);
  }

  return [...groups]
    .map(([key, list]) => {
      const spellings = new Map<string, number>();
      for (const j of list) {
        const n = j.playerName!.trim().replace(/\s+/g, ' ');
        spellings.set(n, (spellings.get(n) ?? 0) + 1);
      }
      const name = [...spellings].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
      const sorted = [...list].sort(bySeason);
      const years = sorted.map((j) => seasonYear(j.season)).filter(Boolean);
      return {
        name,
        key,
        jerseys: sorted,
        clubs: [...new Set(sorted.map((j) => j.club))],
        path: sorted.map((j) => j.club).filter((c, i, all) => c !== all[i - 1]),
        numbers: [...new Set(sorted.map((j) => j.playerNumber?.trim()).filter(Boolean))] as string[],
        firstYear: years.length ? Math.min(...years) : null,
        lastYear: years.length ? Math.max(...years) : null,
        signed: list.filter((j) => j.signed).length,
      };
    })
    .sort((a, b) => b.jerseys.length - a.jerseys.length || a.name.localeCompare(b.name));
}
