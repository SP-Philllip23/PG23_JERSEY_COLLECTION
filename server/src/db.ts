import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { DB_FILE } from './config.js';

// Uses the SQLite that is built into Node.js, so nothing needs compiling on install.
export const db = new DatabaseSync(DB_FILE);
db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

/** Runs fn inside a transaction, rolling back if it throws. */
function transaction(fn: () => void) {
  db.exec('BEGIN');
  try {
    fn();
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

type Params = Record<string, SQLInputValue>;

db.exec(`
  CREATE TABLE IF NOT EXISTS jerseys (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    club            TEXT NOT NULL,
    season          TEXT NOT NULL,
    kit_type        TEXT NOT NULL DEFAULT 'Home',
    player_name     TEXT,
    player_number   TEXT,
    league          TEXT,
    competition     TEXT,
    brand           TEXT,
    sponsor         TEXT,
    size            TEXT,
    condition       TEXT NOT NULL DEFAULT 'Excellent',
    version         TEXT NOT NULL DEFAULT 'Replica',
    signed          INTEGER NOT NULL DEFAULT 0,
    favorite        INTEGER NOT NULL DEFAULT 0,
    primary_color   TEXT NOT NULL DEFAULT '#1f3b73',
    secondary_color TEXT NOT NULL DEFAULT '#ffffff',
    acquired_on     TEXT,
    price_paid      REAL,
    notes           TEXT,
    is_sample       INTEGER NOT NULL DEFAULT 0,
    created_at      TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS photos (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    jersey_id  INTEGER NOT NULL REFERENCES jerseys(id) ON DELETE CASCADE,
    filename   TEXT NOT NULL,
    position   INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_photos_jersey ON photos(jersey_id, position);
`);

type JerseyRow = {
  id: number;
  club: string;
  season: string;
  kit_type: string;
  player_name: string | null;
  player_number: string | null;
  league: string | null;
  competition: string | null;
  brand: string | null;
  sponsor: string | null;
  size: string | null;
  condition: string;
  version: string;
  signed: number;
  favorite: number;
  primary_color: string;
  secondary_color: string;
  acquired_on: string | null;
  price_paid: number | null;
  notes: string | null;
  is_sample: number;
  created_at: string;
  updated_at: string;
};

type PhotoRow = { id: number; jersey_id: number; filename: string; position: number };

export type Photo = { id: number; url: string };

export type Jersey = {
  id: number;
  club: string;
  season: string;
  kitType: string;
  playerName: string | null;
  playerNumber: string | null;
  league: string | null;
  competition: string | null;
  brand: string | null;
  sponsor: string | null;
  size: string | null;
  condition: string;
  version: string;
  signed: boolean;
  favorite: boolean;
  primaryColor: string;
  secondaryColor: string;
  acquiredOn: string | null;
  pricePaid: number | null;
  notes: string | null;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
  photos: Photo[];
};

/** Fields the owner can set when creating or editing a jersey (camelCase, as the API uses). */
export type JerseyInput = Omit<Jersey, 'id' | 'isSample' | 'createdAt' | 'updatedAt' | 'photos'>;

const COLUMN_FOR: Record<keyof JerseyInput, keyof JerseyRow> = {
  club: 'club',
  season: 'season',
  kitType: 'kit_type',
  playerName: 'player_name',
  playerNumber: 'player_number',
  league: 'league',
  competition: 'competition',
  brand: 'brand',
  sponsor: 'sponsor',
  size: 'size',
  condition: 'condition',
  version: 'version',
  signed: 'signed',
  favorite: 'favorite',
  primaryColor: 'primary_color',
  secondaryColor: 'secondary_color',
  acquiredOn: 'acquired_on',
  pricePaid: 'price_paid',
  notes: 'notes',
};

function toJersey(row: JerseyRow, photos: PhotoRow[]): Jersey {
  return {
    id: row.id,
    club: row.club,
    season: row.season,
    kitType: row.kit_type,
    playerName: row.player_name,
    playerNumber: row.player_number,
    league: row.league,
    competition: row.competition,
    brand: row.brand,
    sponsor: row.sponsor,
    size: row.size,
    condition: row.condition,
    version: row.version,
    signed: row.signed === 1,
    favorite: row.favorite === 1,
    primaryColor: row.primary_color,
    secondaryColor: row.secondary_color,
    acquiredOn: row.acquired_on,
    pricePaid: row.price_paid,
    notes: row.notes,
    isSample: row.is_sample === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    photos: photos.map((p) => ({ id: p.id, url: `/uploads/${p.filename}` })),
  };
}

function toParams(input: Partial<JerseyInput>): Params {
  const params: Params = {};
  for (const [key, column] of Object.entries(COLUMN_FOR) as [keyof JerseyInput, string][]) {
    if (!(key in input)) continue;
    const value = input[key];
    params[column] = typeof value === 'boolean' ? (value ? 1 : 0) : (value ?? null);
  }
  return params;
}

const photosStmt = db.prepare('SELECT * FROM photos WHERE jersey_id = ? ORDER BY position, id');
const photosFor = (jerseyId: number) => photosStmt.all(jerseyId) as unknown as PhotoRow[];

export function listJerseys(): Jersey[] {
  const rows = db
    .prepare('SELECT * FROM jerseys ORDER BY created_at DESC, id DESC')
    .all() as unknown as JerseyRow[];
  const allPhotos = db
    .prepare('SELECT * FROM photos ORDER BY position, id')
    .all() as unknown as PhotoRow[];
  const byJersey = new Map<number, PhotoRow[]>();
  for (const p of allPhotos) {
    const list = byJersey.get(p.jersey_id) ?? [];
    list.push(p);
    byJersey.set(p.jersey_id, list);
  }
  return rows.map((r) => toJersey(r, byJersey.get(r.id) ?? []));
}

export function getJersey(id: number): Jersey | undefined {
  const row = db.prepare('SELECT * FROM jerseys WHERE id = ?').get(id) as JerseyRow | undefined;
  return row ? toJersey(row, photosFor(id)) : undefined;
}

export function createJersey(input: JerseyInput, isSample = false): Jersey {
  const params: Params = { ...toParams(input), is_sample: isSample ? 1 : 0 };
  const cols = Object.keys(params);
  const info = db
    .prepare(`INSERT INTO jerseys (${cols.join(', ')}) VALUES (${cols.map((c) => '@' + c).join(', ')})`)
    .run(params);
  return getJersey(Number(info.lastInsertRowid))!;
}

export function updateJersey(id: number, input: Partial<JerseyInput>): Jersey | undefined {
  const params = toParams(input);
  const cols = Object.keys(params);
  if (cols.length > 0) {
    db.prepare(
      `UPDATE jerseys SET ${cols.map((c) => `${c} = @${c}`).join(', ')}, is_sample = 0,
       updated_at = datetime('now') WHERE id = @id`,
    ).run({ ...params, id });
  }
  return getJersey(id);
}

/** Deletes the jersey and returns the photo filenames that should be removed from disk. */
export function deleteJersey(id: number): string[] | undefined {
  const photos = photosFor(id);
  const info = db.prepare('DELETE FROM jerseys WHERE id = ?').run(id);
  return Number(info.changes) > 0 ? photos.map((p) => p.filename) : undefined;
}

export function addPhotos(jerseyId: number, filenames: string[]) {
  const { next } = db
    .prepare('SELECT COALESCE(MAX(position), -1) + 1 AS next FROM photos WHERE jersey_id = ?')
    .get(jerseyId) as { next: number };
  const insert = db.prepare('INSERT INTO photos (jersey_id, filename, position) VALUES (?, ?, ?)');
  transaction(() => filenames.forEach((f, i) => insert.run(jerseyId, f, next + i)));
}

export function deletePhoto(jerseyId: number, photoId: number): string | undefined {
  const photo = db
    .prepare('SELECT * FROM photos WHERE id = ? AND jersey_id = ?')
    .get(photoId, jerseyId) as PhotoRow | undefined;
  if (!photo) return undefined;
  db.prepare('DELETE FROM photos WHERE id = ?').run(photoId);
  return photo.filename;
}

/** Moves a photo to the front so it becomes the cover image. */
export function makeCover(jerseyId: number, photoId: number): boolean {
  const ids = photosFor(jerseyId).map((p) => p.id);
  if (!ids.includes(photoId)) return false;
  const ordered = [photoId, ...ids.filter((id) => id !== photoId)];
  const setPos = db.prepare('UPDATE photos SET position = ? WHERE id = ?');
  transaction(() => ordered.forEach((id, i) => setPos.run(i, id)));
  return true;
}

export function countJerseys(): number {
  return (db.prepare('SELECT COUNT(*) AS n FROM jerseys').get() as { n: number }).n;
}

export function deleteSamples(): number {
  return Number(db.prepare('DELETE FROM jerseys WHERE is_sample = 1').run().changes);
}
