import { seasonYear } from './format';
import type { GoalInput, Jersey, Wish } from './types';

const norm = (s: string | null | undefined) => (s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

/** How a season is written for a goal: 2007 -> "2007/08" (club) or "2007" (year). */
export function seasonLabel(year: number, style: GoalInput['seasonStyle']) {
  return style === 'year' ? String(year) : `${year}/${String(year + 1).slice(-2)}`;
}

/** Does this shirt (or wish) count towards the goal for the season starting in `year`? */
function fits(goal: GoalInput, item: { club: string; kitType: string; season: string | null }, year: number) {
  return (
    norm(item.club) === norm(goal.club) &&
    (!goal.kitType || norm(item.kitType) === norm(goal.kitType)) &&
    !!item.season &&
    seasonYear(item.season) === year
  );
}

export type GoalSlot = {
  year: number;
  label: string;
  /** Shirts in the collection that fill this season. */
  owned: Jersey[];
  /** A wish for this season, if one is on the wishlist. */
  wish: Wish | null;
};

/** Every season of a goal, with what's owned and wished for, plus totals. */
export function goalProgress(goal: GoalInput, jerseys: Jersey[], wishes: Wish[] = []) {
  const slots: GoalSlot[] = [];
  for (let year = goal.fromYear; year <= goal.toYear; year++) {
    slots.push({
      year,
      label: seasonLabel(year, goal.seasonStyle),
      owned: jerseys.filter((j) => fits(goal, j, year)),
      wish: wishes.find((w) => fits(goal, w, year)) ?? null,
    });
  }
  const have = slots.filter((s) => s.owned.length).length;
  return {
    slots,
    have,
    total: slots.length,
    percent: slots.length ? Math.round((have / slots.length) * 100) : 0,
    missing: slots.filter((s) => !s.owned.length),
  };
}
