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
  estimatedValue: z.number().min(0).max(1_000_000).nullable().optional(),
  notes: text(4000),
});

export const jerseyPatchSchema = jerseySchema.partial();

export const PRIORITIES = ['Must have', 'Want', 'Nice to have'] as const;

export const wishSchema = z.object({
  club: z.string().trim().min(1, 'Club is required').max(80),
  season: text(20),
  kitType: z.string().trim().min(1).max(40),
  playerName: text(80),
  playerNumber: text(4),
  version: z.string().trim().min(1).max(40),
  size: text(10),
  priority: z.enum(PRIORITIES),
  budget: z.number().min(0).max(1_000_000).nullable().optional(),
  link: z
    .string()
    .trim()
    .max(500)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional()
    .refine((v) => v == null || /^https?:\/\/\S+$/i.test(v), 'Shop link must start with http:// or https://'),
  notes: text(2000),
  primaryColor: color,
  secondaryColor: color,
});

export const wishPatchSchema = wishSchema.partial();

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email('Enter a valid email address.').max(120));

const newPassword = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(200)
  .regex(/[A-Za-z]/, 'Include at least one letter.')
  .regex(/[0-9]/, 'Include at least one number.');

const name = z.string().trim().min(1, 'Enter your name.').max(60, 'Keep your name under 60 characters.');

export const profileSchema = z.object({ name });

export const registerSchema = z.object({
  name,
  email,
  password: newPassword,
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.').max(200),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.').max(200),
    newPassword,
  })
  .refine((d) => d.currentPassword !== d.newPassword, {
    message: 'Choose a password that’s different from your current one.',
    path: ['newPassword'],
  });

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Enter your password to confirm.').max(200),
});

export const changeEmailSchema = z.object({
  newEmail: email,
  password: z.string().min(1, 'Enter your password to confirm.').max(200),
});

export const tokenSchema = z.object({
  token: z.string().regex(/^[0-9a-f]{64}$/, 'This link is not valid.'),
});

export const publicProfileSchema = z
  .object({
    isPublic: z.boolean(),
    handle: z
      .string()
      .trim()
      .toLowerCase()
      .transform((v) => (v === '' ? null : v))
      .nullable()
      .refine(
        (v) => v == null || /^[a-z0-9](?:[a-z0-9_-]{1,28}[a-z0-9])$/.test(v),
        'Use 3–30 letters, numbers, - or _, starting and ending with a letter or number.',
      ),
    bio: text(160),
  })
  .refine((p) => !p.isPublic || p.handle, {
    message: 'Choose a link name to share your collection.',
    path: ['handle'],
  });

export const forgotSchema = z.object({ email });

export const resetSchema = z.object({
  token: z.string().regex(/^[0-9a-f]{64}$/, 'This reset link is not valid.'),
  password: newPassword,
});

const year = z.number().int().min(1860, 'Use a year from 1860').max(2100, 'Use a year up to 2100');

export const goalSchema = z
  .object({
    title: text(80),
    club: z.string().trim().min(1, 'Club is required').max(80),
    kitType: text(40),
    fromYear: year,
    toYear: year,
    seasonStyle: z.enum(['club', 'year']),
  })
  .refine((g) => g.toYear >= g.fromYear, { message: 'The last season must come after the first', path: ['toYear'] })
  .refine((g) => g.toYear - g.fromYear <= 80, { message: 'A goal can cover at most 80 seasons', path: ['toYear'] });

const goalsScored = z.number().int().min(0).max(99).nullable().optional();

export const memorySchema = z
  .object({
    matchDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose the match date')
      .refine((d) => !Number.isNaN(Date.parse(d)), 'Choose a real date'),
    opponent: z.string().trim().min(1, 'Who was the opponent?').max(80),
    competition: text(80),
    venue: text(80),
    scoreFor: goalsScored,
    scoreAgainst: goalsScored,
    attended: z.boolean(),
    note: text(1000),
  })
  .refine((m) => (m.scoreFor == null) === (m.scoreAgainst == null), {
    message: 'Fill in both sides of the score, or leave both empty',
    path: ['scoreAgainst'],
  });
