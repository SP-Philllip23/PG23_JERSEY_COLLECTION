import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { z } from 'zod';
import { UPLOADS_DIR } from './config.js';
import * as store from './db.js';
import { goalSchema, jerseySchema, memorySchema, wishSchema } from './validation.js';

/*
 * A backup is a .zip holding backup.json (the user's jerseys, wishlist and name) plus every
 * photo under photos/, the profile picture as avatar.<ext> and the cover as cover.<ext>.
 */

const FORMAT = 'pg23-jersey-backup';
const MAX_FILE = 25 * 1024 * 1024; // per file inside the zip
const MAX_ENTRIES = 5000;
const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif']);

const fileOf = (url: string) => path.basename(url); // "/uploads/abc.jpg" -> "abc.jpg"

/** The fields that describe a jersey, without ids and dates that belong to this install. */
function jerseyFields(j: store.Jersey): store.JerseyInput {
  const { id: _id, userId: _u, isSample: _s, createdAt: _c, updatedAt: _up, photos: _p, ...rest } = j;
  return rest;
}

function wishFields(w: store.Wish): store.WishInput {
  const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = w;
  return rest;
}

export async function buildBackup(user: store.User): Promise<Uint8Array> {
  const files: Zippable = {};
  // Photos are already compressed images, so store them as they are (level 0).
  const add = async (zipPath: string, filename: string) => {
    try {
      files[zipPath] = [await readFile(path.join(UPLOADS_DIR, filename)), { level: 0 }];
      return zipPath;
    } catch {
      return null; // a photo missing from disk is left out rather than failing the backup
    }
  };

  const jerseys = [];
  for (const j of store.listJerseys(user.id)) {
    const photos = [];
    for (const p of j.photos) {
      const added = await add(`photos/${fileOf(p.url)}`, fileOf(p.url));
      if (added) photos.push(added);
    }
    const memories = store.listMemories(j.id).map(({ id: _id, jerseyId: _j, createdAt: _c, ...m }) => m);
    jerseys.push({ ...jerseyFields(j), photos, memories });
  }

  const avatar = user.avatarUrl
    ? await add(`avatar${path.extname(fileOf(user.avatarUrl))}`, fileOf(user.avatarUrl))
    : null;
  const cover = user.coverUrl
    ? await add(`cover${path.extname(fileOf(user.coverUrl))}`, fileOf(user.coverUrl))
    : null;

  const data = {
    format: FORMAT,
    version: 1,
    exportedAt: new Date().toISOString(),
    profile: { name: user.name, avatar, cover },
    jerseys,
    wishlist: store.listWishes(user.id).map(wishFields),
    goals: store.listGoals(user.id).map(({ id: _id, createdAt: _c, ...g }) => g),
  };
  files['backup.json'] = strToU8(JSON.stringify(data, null, 2));
  return zipSync(files, { level: 6 });
}

const backupSchema = z.object({
  format: z.literal(FORMAT),
  version: z.literal(1),
  profile: z
    .object({
      name: z.string().optional(),
      avatar: z.string().nullable().optional(),
      cover: z.string().nullable().optional(),
    })
    .optional(),
  jerseys: z.array(z.unknown()).max(MAX_ENTRIES),
  wishlist: z.array(z.unknown()).max(MAX_ENTRIES).optional(),
  // Added later; older backups simply don't have them.
  goals: z.array(z.unknown()).max(MAX_ENTRIES).optional(),
});

export type RestoreResult = {
  jerseysAdded: number;
  jerseysSkipped: number;
  wishesAdded: number;
  wishesSkipped: number;
  goalsAdded: number;
  memoriesAdded: number;
  photosAdded: number;
  avatarRestored: boolean;
  problems: string[];
};

/** Looks like an image by its first bytes, whatever its name says. */
function isImage(bytes: Uint8Array) {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  return (
    (bytes[0] === 0xff && bytes[1] === 0xd8) || // JPEG
    ascii(1, 4) === 'PNG' ||
    (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') ||
    ascii(0, 4) === 'GIF8' ||
    ascii(4, 8) === 'ftyp' // AVIF
  );
}

const norm = (v: string | null | undefined) => (v ?? '').toLowerCase().replace(/\s+/g, '');
const jerseyKey = (j: Pick<store.JerseyInput, 'club' | 'season' | 'kitType' | 'playerName' | 'playerNumber'>) =>
  [j.club, j.season, j.kitType, j.playerName, j.playerNumber].map(norm).join('|');
const wishKey = (w: Pick<store.WishInput, 'club' | 'season' | 'kitType' | 'playerName'>) =>
  [w.club, w.season, w.kitType, w.playerName].map(norm).join('|');

/**
 * Adds a backup's contents to the user's account. Never deletes or overwrites anything:
 * shirts and wishes that are already there are skipped. Throws with a readable message if
 * the file isn't a backup.
 */
export async function restoreBackup(user: store.User, zip: Uint8Array): Promise<RestoreResult> {
  let entries: Record<string, Uint8Array>;
  try {
    // Only unpack the files a backup has, each within a size limit.
    entries = unzipSync(zip, {
      filter: (f) =>
        f.originalSize <= MAX_FILE &&
        (f.name === 'backup.json' || /^photos\/[\w.-]+$/.test(f.name) || /^(avatar|cover)\.\w+$/.test(f.name)),
    });
  } catch {
    throw new Error('That file isn’t a valid backup (.zip) file.');
  }
  if (!entries['backup.json']) throw new Error('That zip file has no backup.json, so it isn’t a PG23 backup.');

  let parsed: z.infer<typeof backupSchema>;
  try {
    parsed = backupSchema.parse(JSON.parse(strFromU8(entries['backup.json'])));
  } catch {
    throw new Error('That backup file is damaged or from a newer version of the app.');
  }

  const result: RestoreResult = {
    jerseysAdded: 0,
    jerseysSkipped: 0,
    wishesAdded: 0,
    wishesSkipped: 0,
    goalsAdded: 0,
    memoriesAdded: 0,
    photosAdded: 0,
    avatarRestored: false,
    problems: [],
  };

  /** Saves an image from the zip under a new random name; returns the name, or null. */
  const savePhoto = async (zipPath: unknown): Promise<string | null> => {
    if (typeof zipPath !== 'string') return null;
    const bytes = entries[zipPath];
    const ext = path.extname(zipPath).toLowerCase();
    if (!bytes || !IMAGE_EXT.has(ext) || !isImage(bytes)) return null;
    const name = `${randomUUID()}${ext === '.jpeg' ? '.jpg' : ext}`;
    await writeFile(path.join(UPLOADS_DIR, name), bytes);
    return name;
  };

  const have = new Set(store.listJerseys(user.id).map(jerseyKey));
  for (const [i, raw] of parsed.jerseys.entries()) {
    const item = jerseySchema.safeParse(raw);
    if (!item.success) {
      result.problems.push(`Jersey ${i + 1} was skipped: ${item.error.issues[0]?.message ?? 'invalid'}`);
      continue;
    }
    const input = item.data as store.JerseyInput;
    const key = jerseyKey(input);
    if (have.has(key)) {
      result.jerseysSkipped++;
      continue;
    }
    have.add(key);
    const jersey = store.createJersey(input, user.id);
    const photos = Array.isArray((raw as { photos?: unknown }).photos) ? (raw as { photos: unknown[] }).photos : [];
    const saved: string[] = [];
    for (const p of photos.slice(0, 50)) {
      const name = await savePhoto(p);
      if (name) saved.push(name);
    }
    if (saved.length) store.addPhotos(jersey.id, saved);
    result.photosAdded += saved.length;
    const memories = Array.isArray((raw as { memories?: unknown }).memories)
      ? (raw as { memories: unknown[] }).memories
      : [];
    for (const m of memories.slice(0, 200)) {
      const memory = memorySchema.safeParse(m);
      if (!memory.success) continue;
      const d = memory.data;
      store.createMemory(jersey.id, {
        matchDate: d.matchDate,
        opponent: d.opponent,
        competition: d.competition ?? null,
        venue: d.venue ?? null,
        scoreFor: d.scoreFor ?? null,
        scoreAgainst: d.scoreAgainst ?? null,
        attended: d.attended,
        note: d.note ?? null,
      });
      result.memoriesAdded++;
    }
    result.jerseysAdded++;
  }

  const wished = new Set(store.listWishes(user.id).map(wishKey));
  for (const [i, raw] of (parsed.wishlist ?? []).entries()) {
    const item = wishSchema.safeParse(raw);
    if (!item.success) {
      result.problems.push(`Wish ${i + 1} was skipped: ${item.error.issues[0]?.message ?? 'invalid'}`);
      continue;
    }
    const key = wishKey(item.data as store.WishInput);
    if (wished.has(key)) {
      result.wishesSkipped++;
      continue;
    }
    wished.add(key);
    store.createWish(user.id, item.data as store.WishInput);
    result.wishesAdded++;
  }

  const goalKey = (g: { club: string; kitType: string | null; fromYear: number; toYear: number }) =>
    [g.club, g.kitType, g.fromYear, g.toYear].map((v) => norm(String(v ?? ''))).join('|');
  const goals = new Set(store.listGoals(user.id).map(goalKey));
  for (const raw of parsed.goals ?? []) {
    const item = goalSchema.safeParse(raw);
    if (!item.success) continue;
    const d = item.data;
    const goal = { club: d.club, kitType: d.kitType ?? null, fromYear: d.fromYear, toYear: d.toYear };
    if (goals.has(goalKey(goal))) continue;
    goals.add(goalKey(goal));
    store.createGoal(user.id, { ...goal, title: d.title ?? `${d.club} shirts`, seasonStyle: d.seasonStyle });
    result.goalsAdded++;
  }

  // The profile picture only comes back if the account doesn't have one now.
  if (!user.avatarUrl && parsed.profile?.avatar) {
    const name = await savePhoto(parsed.profile.avatar);
    if (name) {
      store.setAvatar(user.id, name);
      result.avatarRestored = true;
    }
  }
  // Likewise the cover picture.
  if (!user.coverUrl && parsed.profile?.cover) {
    const name = await savePhoto(parsed.profile.cover);
    if (name) store.setCover(user.id, name);
  }

  return result;
}

export type ImportResult = {
  added: number;
  skipped: number;
  /** Rows that couldn't be added, by their position in the list (1-based). */
  errors: { row: number; message: string }[];
};

/** Adds many jerseys at once (from a spreadsheet), skipping ones already in the collection. */
export function importJerseys(user: store.User, rows: unknown[]): ImportResult {
  const result: ImportResult = { added: 0, skipped: 0, errors: [] };
  const have = new Set(store.listJerseys(user.id).map(jerseyKey));
  rows.forEach((raw, i) => {
    const item = jerseySchema.safeParse(raw);
    if (!item.success) {
      const issue = item.error.issues[0];
      result.errors.push({
        row: i + 1,
        message: issue ? `${issue.path.join('.') || 'row'}: ${issue.message}` : 'Invalid row',
      });
      return;
    }
    const input = item.data as store.JerseyInput;
    const key = jerseyKey(input);
    if (have.has(key)) {
      result.skipped++;
      return;
    }
    have.add(key);
    store.createJersey(input, user.id);
    result.added++;
  });
  return result;
}
