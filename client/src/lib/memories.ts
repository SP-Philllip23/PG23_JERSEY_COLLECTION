import type { Memory } from './types';

/** Won, drawn or lost, from the shirt's side; null when there's no score. */
export function matchResult(m: Pick<Memory, 'scoreFor' | 'scoreAgainst'>) {
  if (m.scoreFor == null || m.scoreAgainst == null) return null;
  if (m.scoreFor > m.scoreAgainst) return { code: 'W' as const, word: 'Won' };
  if (m.scoreFor < m.scoreAgainst) return { code: 'L' as const, word: 'Lost' };
  return { code: 'D' as const, word: 'Drew' };
}

/** "4 matches · 3 at the ground · won 2, drew 1, lost 1" */
export function memorySummary(memories: Memory[]) {
  const n = memories.length;
  const there = memories.filter((m) => m.attended).length;
  const tally = { W: 0, D: 0, L: 0 };
  for (const m of memories) {
    const r = matchResult(m);
    if (r) tally[r.code]++;
  }
  const parts = [`${n} match${n === 1 ? '' : 'es'}`];
  if (there) parts.push(`${there} at the ground`);
  if (tally.W + tally.D + tally.L) {
    parts.push(
      [tally.W && `won ${tally.W}`, tally.D && `drew ${tally.D}`, tally.L && `lost ${tally.L}`]
        .filter(Boolean)
        .join(', '),
    );
  }
  return parts.join(' · ');
}
