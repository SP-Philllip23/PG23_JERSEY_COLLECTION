import { z } from 'zod';

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional();

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a hex colour like #1f3b73');

export const jerseySchema = z.object({
  club: z.string().trim().min(1, 'Club is required').max(80),
  season: z.string().trim().min(1, 'Season is required').max(20),
  kitType: z.string().trim().min(1).max(40),
  playerName: text(80),
  playerNumber: text(4),
  league: text(80),
  competition: text(80),
  brand: text(40),
  sponsor: text(60),
  size: text(10),
  condition: z.string().trim().min(1).max(40),
  version: z.string().trim().min(1).max(40),
  signed: z.boolean(),
  favorite: z.boolean(),
  primaryColor: color,
  secondaryColor: color,
  acquiredOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional()
    .or(z.literal('').transform(() => null)),
  pricePaid: z.number().min(0).max(1_000_000).nullable().optional(),
  notes: text(4000),
});

export const jerseyPatchSchema = jerseySchema.partial();
