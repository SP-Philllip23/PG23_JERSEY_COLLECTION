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

  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL DEFAULT 'member',
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS wishlist (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    club            TEXT NOT NULL,
    season          TEXT,
    kit_type        TEXT NOT NULL DEFAULT 'Home',
    player_name     TEXT,
    player_number   TEXT,
    version         TEXT NOT NULL DEFAULT 'Replica',
    size            TEXT,
    priority        TEXT NOT NULL DEFAULT 'Want',
    budget          REAL,
    link            TEXT,
    notes           TEXT,
    primary_color   TEXT NOT NULL DEFAULT '#da291c',
    secondary_color TEXT NOT NULL DEFAULT '#ffffff',
    created_at      TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_wishlist_user ON wishlist(user_id);

  CREATE TABLE IF NOT EXISTS password_resets (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// Bumped on every password reset, so sessions from before the reset stop working.
const userColumns = db.prepare('PRAGMA table_info(users)').all() as { name: string }[];
if (!userColumns.some((c) => c.name === 'session_version')) {
  db.exec('ALTER TABLE users ADD COLUMN session_version INTEGER NOT NULL DEFAULT 0');
}
if (!userColumns.some((c) => c.name === 'avatar')) {
  db.exec('ALTER TABLE users ADD COLUMN avatar TEXT');
}
// A wide picture across the top of the profile; without one, the profile shows a strip of shirts.
if (!userColumns.some((c) => c.name === 'cover')) {
  db.exec('ALTER TABLE users ADD COLUMN cover TEXT');
}
// Public collection pages: an opt-in flag, a unique link name and a short bio.
if (!userColumns.some((c) => c.name === 'handle')) {
  db.exec(`
    ALTER TABLE users ADD COLUMN handle TEXT;
    ALTER TABLE users ADD COLUMN is_public INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE users ADD COLUMN bio TEXT;
  `);
}
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_handle ON users(handle) WHERE handle IS NOT NULL');
// A requested email change waits here until the link sent to the new address is opened.
if (!userColumns.some((c) => c.name === 'pending_email')) {
  db.exec(`
    ALTER TABLE users ADD COLUMN pending_email TEXT;
    ALTER TABLE users ADD COLUMN email_token_hash TEXT;
    ALTER TABLE users ADD COLUMN email_token_expires INTEGER;
  `);
}

// Older databases have no owner column on jerseys: add it. Jerseys with no owner yet are
// given to the first person who registers (the site owner).
const jerseyColumns = db.prepare('PRAGMA table_info(jerseys)').all() as { name: string }[];
if (!jerseyColumns.some((c) => c.name === 'user_id')) {
  db.exec('ALTER TABLE jerseys ADD COLUMN user_id INTEGER REFERENCES users(id) ON DELETE CASCADE');
}
db.exec('CREATE INDEX IF NOT EXISTS idx_jerseys_user ON jerseys(user_id)');
// What the owner thinks the shirt is worth today (private, like the price paid).
if (!jerseyColumns.some((c) => c.name === 'estimated_value')) {
  db.exec('ALTER TABLE jerseys ADD COLUMN estimated_value REAL');
}

// One row per member who liked a jersey.
db.exec(`
  CREATE TABLE IF NOT EXISTS likes (
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    jersey_id  INTEGER NOT NULL REFERENCES jerseys(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, jersey_id)
  );
  CREATE INDEX IF NOT EXISTS idx_likes_jersey ON likes(jersey_id);

  -- A target to collect towards, e.g. every Manchester United home shirt from 2000 to 2024.
  CREATE TABLE IF NOT EXISTS goals (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title        TEXT NOT NULL,
    club         TEXT NOT NULL,
    kit_type     TEXT,                          -- NULL means any kit
    from_year    INTEGER NOT NULL,
    to_year      INTEGER NOT NULL,
    season_style TEXT NOT NULL DEFAULT 'club',  -- 'club' = 2007/08, 'year' = 2016
    created_at   TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_goals_user ON goals(user_id);

  -- Matches a shirt was worn or watched at.
  CREATE TABLE IF NOT EXISTS memories (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    jersey_id     INTEGER NOT NULL REFERENCES jerseys(id) ON DELETE CASCADE,
    match_date    TEXT NOT NULL,
    opponent      TEXT NOT NULL,
    competition   TEXT,
    venue         TEXT,
    score_for     INTEGER,
    score_against INTEGER,
    attended      INTEGER NOT NULL DEFAULT 0,
    note          TEXT,
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_memories_jersey ON memories(jersey_id, match_date);

  -- Site-wide choices, such as which shirts the home page shows.
  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

type JerseyRow = {
  id: number;
  user_id: number | null;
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
  estimated_value: number | null;
  notes: string | null;
  is_sample: number;
  created_at: string;
  updated_at: string;
};

type PhotoRow = { id: number; jersey_id: number; filename: string; position: number };

export type Photo = { id: number; url: string };

export type Jersey = {
  id: number;
  userId: number | null;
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
  estimatedValue: number | null;
  notes: string | null;
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
  photos: Photo[];
};

/** Fields the owner can set when creating or editing a jersey (camelCase, as the API uses). */
export type JerseyInput = Omit<Jersey, 'id' | 'userId' | 'isSample' | 'createdAt' | 'updatedAt' | 'photos'>;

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
  estimatedValue: 'estimated_value',
  notes: 'notes',
};

function toJersey(row: JerseyRow, photos: PhotoRow[]): Jersey {
  return {
    id: row.id,
    userId: row.user_id,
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
    estimatedValue: row.estimated_value,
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

/** One user's jerseys, or with null the site owner's showcase (plus any not yet claimed). */
export function listJerseys(userId: number | null): Jersey[] {
  const owner = siteOwnerId();
  const rows = (
    userId != null
      ? db.prepare('SELECT * FROM jerseys WHERE user_id = ? ORDER BY created_at DESC, id DESC').all(userId)
      : db
          .prepare(
            'SELECT * FROM jerseys WHERE user_id IS NULL OR user_id = ? ORDER BY created_at DESC, id DESC',
          )
          .all(owner ?? -1)
  ) as unknown as JerseyRow[];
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

export function createJersey(input: JerseyInput, userId: number | null, isSample = false): Jersey {
  const params: Params = { ...toParams(input), user_id: userId, is_sample: isSample ? 1 : 0 };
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

export function isEmpty(): boolean {
  const { n } = db
    .prepare('SELECT (SELECT COUNT(*) FROM jerseys) + (SELECT COUNT(*) FROM users) AS n')
    .get() as { n: number };
  return n === 0;
}

export function deleteSamples(userId: number): number {
  return Number(
    db.prepare('DELETE FROM jerseys WHERE is_sample = 1 AND user_id = ?').run(userId).changes,
  );
}

/* ---------- Users ---------- */

type UserRow = {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: string;
  session_version: number;
  avatar: string | null;
  cover: string | null;
  pending_email: string | null;
  email_token_hash: string | null;
  email_token_expires: number | null;
  handle: string | null;
  is_public: number;
  bio: string | null;
  created_at: string;
};

export type User = {
  id: number;
  name: string;
  email: string;
  role: 'owner' | 'member';
  avatarUrl: string | null;
  coverUrl: string | null;
  /** A new email waiting to be confirmed, if the confirmation link hasn't expired. */
  pendingEmail: string | null;
  /** Link name for the public page at /u/<handle>. */
  handle: string | null;
  isPublic: boolean;
  bio: string | null;
  createdAt: string;
};

const toUser = (r: UserRow): User => ({
  id: r.id,
  name: r.name,
  email: r.email,
  role: r.role === 'owner' ? 'owner' : 'member',
  avatarUrl: r.avatar ? `/uploads/${r.avatar}` : null,
  coverUrl: r.cover ? `/uploads/${r.cover}` : null,
  pendingEmail:
    r.pending_email && (r.email_token_expires ?? 0) > Date.now() ? r.pending_email : null,
  handle: r.handle,
  isPublic: r.is_public === 1,
  bio: r.bio,
  createdAt: r.created_at,
});

/** Sets (or with null clears) the profile picture; returns the old file name to delete. */
export function setAvatar(id: number, filename: string | null): string | null {
  const old = db.prepare('SELECT avatar FROM users WHERE id = ?').get(id) as
    | { avatar: string | null }
    | undefined;
  db.prepare('UPDATE users SET avatar = ? WHERE id = ?').run(filename, id);
  return old?.avatar ?? null;
}

/** Sets (or with null clears) the profile cover picture; returns the old file name to delete. */
export function setCover(id: number, filename: string | null): string | null {
  const old = db.prepare('SELECT cover FROM users WHERE id = ?').get(id) as
    | { cover: string | null }
    | undefined;
  db.prepare('UPDATE users SET cover = ? WHERE id = ?').run(filename, id);
  return old?.cover ?? null;
}

export function updateUserName(id: number, name: string): User | undefined {
  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, id);
  return getUser(id);
}

export function siteOwnerId(): number | undefined {
  const row = db.prepare("SELECT id FROM users WHERE role = 'owner' ORDER BY id LIMIT 1").get() as
    | { id: number }
    | undefined;
  return row?.id;
}

export function getUser(id: number): User | undefined {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
  return row ? toUser(row) : undefined;
}

export function findUserByEmail(email: string): (User & { passwordHash: string }) | undefined {
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as UserRow | undefined;
  return row ? { ...toUser(row), passwordHash: row.password_hash } : undefined;
}

/**
 * Creates an account. The very first account becomes the site owner and takes over the
 * jerseys that were there before accounts existed. Returns undefined if the email is taken.
 */
export function createUser(name: string, email: string, passwordHash: string): User | undefined {
  if (findUserByEmail(email)) return undefined;
  let id = 0;
  transaction(() => {
    const first = siteOwnerId() === undefined;
    const info = db
      .prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
      .run(name, email, passwordHash, first ? 'owner' : 'member');
    id = Number(info.lastInsertRowid);
    if (first) db.prepare('UPDATE jerseys SET user_id = ? WHERE user_id IS NULL').run(id);
  });
  return getUser(id);
}

/** The user for a session, if the account exists and the session predates no password reset. */
export function getSessionUser(id: number, sessionVersion: number): User | undefined {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as UserRow | undefined;
  return row && row.session_version === sessionVersion ? toUser(row) : undefined;
}

export function sessionVersion(id: number): number {
  const row = db.prepare('SELECT session_version FROM users WHERE id = ?').get(id) as
    | { session_version: number }
    | undefined;
  return row?.session_version ?? 0;
}

/* ---------- Password resets ---------- */

/** Stores a reset token (only its hash), replacing any earlier one for the same user. */
export function saveResetToken(userId: number, tokenHash: string, expiresAt: number) {
  transaction(() => {
    db.prepare('DELETE FROM password_resets WHERE user_id = ? OR expires_at < ?').run(userId, Date.now());
    db.prepare('INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)').run(
      userId,
      tokenHash,
      expiresAt,
    );
  });
}

/** The user a reset token belongs to, if the token exists and hasn't expired. */
export function userForResetToken(tokenHash: string): User | undefined {
  const row = db
    .prepare('SELECT user_id FROM password_resets WHERE token_hash = ? AND expires_at > ?')
    .get(tokenHash, Date.now()) as { user_id: number } | undefined;
  return row ? getUser(row.user_id) : undefined;
}

/** Sets a new password, uses up every reset link and ends all existing sessions. */
export function setPassword(userId: number, passwordHash: string) {
  transaction(() => {
    db.prepare(
      'UPDATE users SET password_hash = ?, session_version = session_version + 1 WHERE id = ?',
    ).run(passwordHash, userId);
    db.prepare('DELETE FROM password_resets WHERE user_id = ?').run(userId);
  });
}

/**
 * Deletes an account with its jerseys, photos and reset links. Returns the files (jersey
 * photos, profile picture and cover) that should now be removed from disk.
 */
export function deleteUser(id: number): string[] {
  const files = (
    db
      .prepare(
        'SELECT p.filename FROM photos p JOIN jerseys j ON j.id = p.jersey_id WHERE j.user_id = ?',
      )
      .all(id) as { filename: string }[]
  ).map((r) => r.filename);
  const pictures = db.prepare('SELECT avatar, cover FROM users WHERE id = ?').get(id) as
    | { avatar: string | null; cover: string | null }
    | undefined;
  if (pictures?.avatar) files.push(pictures.avatar);
  if (pictures?.cover) files.push(pictures.cover);
  transaction(() => {
    // Deleted explicitly, not left to ON DELETE CASCADE, in case an older database lacks it.
    db.prepare('DELETE FROM jerseys WHERE user_id = ?').run(id);
    db.prepare('DELETE FROM wishlist WHERE user_id = ?').run(id);
    db.prepare('DELETE FROM password_resets WHERE user_id = ?').run(id);
    db.prepare('DELETE FROM users WHERE id = ?').run(id);
  });
  return files;
}

/* ---------- Email changes ---------- */

export function emailTaken(email: string, exceptUserId: number): boolean {
  return !!db.prepare('SELECT 1 FROM users WHERE email = ? AND id != ?').get(email, exceptUserId);
}

/** Remembers the new email and a hash of its confirmation token (replacing any earlier one). */
export function requestEmailChange(id: number, email: string, tokenHash: string, expires: number) {
  db.prepare(
    'UPDATE users SET pending_email = ?, email_token_hash = ?, email_token_expires = ? WHERE id = ?',
  ).run(email, tokenHash, expires, id);
}

export function cancelEmailChange(id: number) {
  db.prepare(
    'UPDATE users SET pending_email = NULL, email_token_hash = NULL, email_token_expires = NULL WHERE id = ?',
  ).run(id);
}

/**
 * Applies the email change a token belongs to. Returns the updated user, "taken" if someone
 * else has registered that email in the meantime, or undefined if the token is invalid.
 */
export function confirmEmailChange(tokenHash: string): User | 'taken' | undefined {
  const row = db
    .prepare('SELECT * FROM users WHERE email_token_hash = ? AND email_token_expires > ?')
    .get(tokenHash, Date.now()) as UserRow | undefined;
  if (!row?.pending_email) return undefined;
  if (emailTaken(row.pending_email, row.id)) {
    cancelEmailChange(row.id);
    return 'taken';
  }
  db.prepare(
    `UPDATE users SET email = pending_email, pending_email = NULL, email_token_hash = NULL,
     email_token_expires = NULL WHERE id = ?`,
  ).run(row.id);
  // Reset links were sent to the old address, so they shouldn't work any more.
  db.prepare('DELETE FROM password_resets WHERE user_id = ?').run(row.id);
  return getUser(row.id);
}

/* ---------- Wishlist ---------- */

type WishRow = {
  id: number;
  user_id: number;
  club: string;
  season: string | null;
  kit_type: string;
  player_name: string | null;
  player_number: string | null;
  version: string;
  size: string | null;
  priority: string;
  budget: number | null;
  link: string | null;
  notes: string | null;
  primary_color: string;
  secondary_color: string;
  created_at: string;
  updated_at: string;
};

export type Wish = {
  id: number;
  club: string;
  season: string | null;
  kitType: string;
  playerName: string | null;
  playerNumber: string | null;
  version: string;
  size: string | null;
  priority: string;
  budget: number | null;
  link: string | null;
  notes: string | null;
  primaryColor: string;
  secondaryColor: string;
  createdAt: string;
  updatedAt: string;
};

export type WishInput = Omit<Wish, 'id' | 'createdAt' | 'updatedAt'>;

const WISH_COLUMN: Record<keyof WishInput, keyof WishRow> = {
  club: 'club',
  season: 'season',
  kitType: 'kit_type',
  playerName: 'player_name',
  playerNumber: 'player_number',
  version: 'version',
  size: 'size',
  priority: 'priority',
  budget: 'budget',
  link: 'link',
  notes: 'notes',
  primaryColor: 'primary_color',
  secondaryColor: 'secondary_color',
};

const toWish = (r: WishRow): Wish => ({
  id: r.id,
  club: r.club,
  season: r.season,
  kitType: r.kit_type,
  playerName: r.player_name,
  playerNumber: r.player_number,
  version: r.version,
  size: r.size,
  priority: r.priority,
  budget: r.budget,
  link: r.link,
  notes: r.notes,
  primaryColor: r.primary_color,
  secondaryColor: r.secondary_color,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

function wishParams(input: Partial<WishInput>): Params {
  const params: Params = {};
  for (const [key, column] of Object.entries(WISH_COLUMN) as [keyof WishInput, string][]) {
    if (key in input) params[column] = input[key] ?? null;
  }
  return params;
}

export function listWishes(userId: number): Wish[] {
  return (
    db
      .prepare('SELECT * FROM wishlist WHERE user_id = ? ORDER BY created_at DESC, id DESC')
      .all(userId) as unknown as WishRow[]
  ).map(toWish);
}

/** A wish, only if it belongs to this user. */
export function getWish(userId: number, id: number): Wish | undefined {
  const row = db.prepare('SELECT * FROM wishlist WHERE id = ? AND user_id = ?').get(id, userId) as
    | WishRow
    | undefined;
  return row ? toWish(row) : undefined;
}

export function createWish(userId: number, input: WishInput): Wish {
  const params: Params = { ...wishParams(input), user_id: userId };
  const cols = Object.keys(params);
  const info = db
    .prepare(`INSERT INTO wishlist (${cols.join(', ')}) VALUES (${cols.map((c) => '@' + c).join(', ')})`)
    .run(params);
  return getWish(userId, Number(info.lastInsertRowid))!;
}

export function updateWish(userId: number, id: number, input: Partial<WishInput>): Wish | undefined {
  const params = wishParams(input);
  const cols = Object.keys(params);
  if (cols.length > 0) {
    db.prepare(
      `UPDATE wishlist SET ${cols.map((c) => `${c} = @${c}`).join(', ')}, updated_at = datetime('now')
       WHERE id = @id AND user_id = @user_id`,
    ).run({ ...params, id, user_id: userId });
  }
  return getWish(userId, id);
}

export function deleteWish(userId: number, id: number): boolean {
  return Number(db.prepare('DELETE FROM wishlist WHERE id = ? AND user_id = ?').run(id, userId).changes) > 0;
}

/* ---------- Public collections ---------- */

export function handleTaken(handle: string, exceptUserId: number): boolean {
  return !!db.prepare('SELECT 1 FROM users WHERE handle = ? AND id != ?').get(handle, exceptUserId);
}

export function updatePublicProfile(
  id: number,
  p: { isPublic: boolean; handle: string | null; bio: string | null },
): User | undefined {
  db.prepare('UPDATE users SET is_public = ?, handle = ?, bio = ? WHERE id = ?').run(
    p.isPublic ? 1 : 0,
    p.handle,
    p.bio,
    id,
  );
  return getUser(id);
}

/** What anyone may see about a member who made their collection public. */
export type PublicMember = {
  name: string;
  handle: string;
  bio: string | null;
  avatarUrl: string | null;
  coverUrl: string | null;
  memberSince: string;
  jerseyCount: number;
  likeCount: number;
};

type MemberRow = UserRow & { jersey_count: number; like_count: number };

const toMember = (r: MemberRow): PublicMember => ({
  name: r.name,
  handle: r.handle!,
  bio: r.bio,
  avatarUrl: r.avatar ? `/uploads/${r.avatar}` : null,
  coverUrl: r.cover ? `/uploads/${r.cover}` : null,
  memberSince: r.created_at,
  jerseyCount: r.jersey_count,
  likeCount: r.like_count,
});

const MEMBER_SQL = `SELECT u.*, (SELECT COUNT(*) FROM jerseys j WHERE j.user_id = u.id) AS jersey_count,
    (SELECT COUNT(*) FROM likes l JOIN jerseys j ON j.id = l.jersey_id WHERE j.user_id = u.id) AS like_count
  FROM users u WHERE u.is_public = 1 AND u.handle IS NOT NULL`;

export function listPublicMembers(): PublicMember[] {
  return (
    db.prepare(`${MEMBER_SQL} ORDER BY jersey_count DESC, u.name`).all() as unknown as MemberRow[]
  ).map(toMember);
}

export function getPublicMember(handle: string): (PublicMember & { userId: number }) | undefined {
  const row = db.prepare(`${MEMBER_SQL} AND u.handle = ?`).get(handle) as
    | MemberRow
    | undefined;
  return row ? { ...toMember(row), userId: row.id } : undefined;
}

/* ---------- Likes ---------- */

/** Like count per jersey, and which of them the viewer has liked. */
export function likeInfo(jerseyIds: number[], viewerId: number | undefined) {
  const counts = new Map<number, number>();
  const mine = new Set<number>();
  if (!jerseyIds.length) return { counts, mine };
  const marks = jerseyIds.map(() => '?').join(',');
  for (const r of db
    .prepare(`SELECT jersey_id, COUNT(*) AS n FROM likes WHERE jersey_id IN (${marks}) GROUP BY jersey_id`)
    .all(...jerseyIds) as { jersey_id: number; n: number }[]) {
    counts.set(r.jersey_id, r.n);
  }
  if (viewerId != null) {
    for (const r of db
      .prepare(`SELECT jersey_id FROM likes WHERE user_id = ? AND jersey_id IN (${marks})`)
      .all(viewerId, ...jerseyIds) as { jersey_id: number }[]) {
      mine.add(r.jersey_id);
    }
  }
  return { counts, mine };
}

export function setLike(userId: number, jerseyId: number, liked: boolean) {
  if (liked) {
    db.prepare('INSERT OR IGNORE INTO likes (user_id, jersey_id) VALUES (?, ?)').run(userId, jerseyId);
  } else {
    db.prepare('DELETE FROM likes WHERE user_id = ? AND jersey_id = ?').run(userId, jerseyId);
  }
}

/** Is this jersey on a public page (a public member's, or the site showcase)? */
export function isJerseyPublic(jersey: Jersey): boolean {
  if (jersey.userId == null || jersey.userId === siteOwnerId()) return true;
  return !!db
    .prepare('SELECT 1 FROM users WHERE id = ? AND is_public = 1 AND handle IS NOT NULL')
    .get(jersey.userId);
}

/** The most-liked shirts from public collections, with who owns them. */
export function mostLiked(limit = 8): { jersey: Jersey; owner: { name: string; handle: string } }[] {
  const rows = db
    .prepare(
      `SELECT j.id, u.name, u.handle, COUNT(*) AS n FROM likes l
         JOIN jerseys j ON j.id = l.jersey_id
         JOIN users u ON u.id = j.user_id
       WHERE u.is_public = 1 AND u.handle IS NOT NULL
       GROUP BY j.id ORDER BY n DESC, MAX(l.created_at) DESC LIMIT ?`,
    )
    .all(limit) as { id: number; name: string; handle: string }[];
  return rows.flatMap((r) => {
    const jersey = getJersey(r.id);
    return jersey ? [{ jersey, owner: { name: r.name, handle: r.handle } }] : [];
  });
}

/* ---------- Collection goals ---------- */

type GoalRow = {
  id: number;
  user_id: number;
  title: string;
  club: string;
  kit_type: string | null;
  from_year: number;
  to_year: number;
  season_style: string;
  created_at: string;
};

export type Goal = {
  id: number;
  title: string;
  club: string;
  /** null means any kit counts. */
  kitType: string | null;
  fromYear: number;
  toYear: number;
  seasonStyle: 'club' | 'year';
  createdAt: string;
};

export type GoalInput = Omit<Goal, 'id' | 'createdAt'>;

const toGoal = (r: GoalRow): Goal => ({
  id: r.id,
  title: r.title,
  club: r.club,
  kitType: r.kit_type,
  fromYear: r.from_year,
  toYear: r.to_year,
  seasonStyle: r.season_style === 'year' ? 'year' : 'club',
  createdAt: r.created_at,
});

const goalParams = (g: GoalInput) => ({
  title: g.title,
  club: g.club,
  kit_type: g.kitType,
  from_year: g.fromYear,
  to_year: g.toYear,
  season_style: g.seasonStyle,
});

export function listGoals(userId: number): Goal[] {
  return (
    db.prepare('SELECT * FROM goals WHERE user_id = ? ORDER BY created_at, id').all(userId) as unknown as GoalRow[]
  ).map(toGoal);
}

export function getGoal(userId: number, id: number): Goal | undefined {
  const row = db.prepare('SELECT * FROM goals WHERE id = ? AND user_id = ?').get(id, userId) as GoalRow | undefined;
  return row ? toGoal(row) : undefined;
}

export function createGoal(userId: number, g: GoalInput): Goal {
  const info = db
    .prepare(
      `INSERT INTO goals (user_id, title, club, kit_type, from_year, to_year, season_style)
       VALUES (@user_id, @title, @club, @kit_type, @from_year, @to_year, @season_style)`,
    )
    .run({ ...goalParams(g), user_id: userId });
  return getGoal(userId, Number(info.lastInsertRowid))!;
}

export function updateGoal(userId: number, id: number, g: GoalInput): Goal | undefined {
  db.prepare(
    `UPDATE goals SET title = @title, club = @club, kit_type = @kit_type, from_year = @from_year,
     to_year = @to_year, season_style = @season_style WHERE id = @id AND user_id = @user_id`,
  ).run({ ...goalParams(g), id, user_id: userId });
  return getGoal(userId, id);
}

export function deleteGoal(userId: number, id: number): boolean {
  return Number(db.prepare('DELETE FROM goals WHERE id = ? AND user_id = ?').run(id, userId).changes) > 0;
}

/* ---------- Matchday memories ---------- */

type MemoryRow = {
  id: number;
  jersey_id: number;
  match_date: string;
  opponent: string;
  competition: string | null;
  venue: string | null;
  score_for: number | null;
  score_against: number | null;
  attended: number;
  note: string | null;
  created_at: string;
};

export type Memory = {
  id: number;
  jerseyId: number;
  matchDate: string;
  opponent: string;
  competition: string | null;
  venue: string | null;
  /** Goals for the shirt's team, and against it. */
  scoreFor: number | null;
  scoreAgainst: number | null;
  /** true: was at the ground; false: watched it. */
  attended: boolean;
  note: string | null;
  createdAt: string;
};

export type MemoryInput = Omit<Memory, 'id' | 'jerseyId' | 'createdAt'>;

const toMemory = (r: MemoryRow): Memory => ({
  id: r.id,
  jerseyId: r.jersey_id,
  matchDate: r.match_date,
  opponent: r.opponent,
  competition: r.competition,
  venue: r.venue,
  scoreFor: r.score_for,
  scoreAgainst: r.score_against,
  attended: r.attended === 1,
  note: r.note,
  createdAt: r.created_at,
});

const memoryParams = (m: MemoryInput) => ({
  match_date: m.matchDate,
  opponent: m.opponent,
  competition: m.competition,
  venue: m.venue,
  score_for: m.scoreFor,
  score_against: m.scoreAgainst,
  attended: m.attended ? 1 : 0,
  note: m.note,
});

/** A jersey's memories, oldest match first. */
export function listMemories(jerseyId: number): Memory[] {
  return (
    db
      .prepare('SELECT * FROM memories WHERE jersey_id = ? ORDER BY match_date, id')
      .all(jerseyId) as unknown as MemoryRow[]
  ).map(toMemory);
}

export function getMemory(jerseyId: number, id: number): Memory | undefined {
  const row = db.prepare('SELECT * FROM memories WHERE id = ? AND jersey_id = ?').get(id, jerseyId) as
    | MemoryRow
    | undefined;
  return row ? toMemory(row) : undefined;
}

export function createMemory(jerseyId: number, m: MemoryInput): Memory {
  const info = db
    .prepare(
      `INSERT INTO memories (jersey_id, match_date, opponent, competition, venue, score_for, score_against, attended, note)
       VALUES (@jersey_id, @match_date, @opponent, @competition, @venue, @score_for, @score_against, @attended, @note)`,
    )
    .run({ ...memoryParams(m), jersey_id: jerseyId });
  return getMemory(jerseyId, Number(info.lastInsertRowid))!;
}

export function updateMemory(jerseyId: number, id: number, m: MemoryInput): Memory | undefined {
  db.prepare(
    `UPDATE memories SET match_date = @match_date, opponent = @opponent, competition = @competition,
     venue = @venue, score_for = @score_for, score_against = @score_against, attended = @attended,
     note = @note WHERE id = @id AND jersey_id = @jersey_id`,
  ).run({ ...memoryParams(m), id, jersey_id: jerseyId });
  return getMemory(jerseyId, id);
}

export function deleteMemory(jerseyId: number, id: number): boolean {
  return Number(db.prepare('DELETE FROM memories WHERE id = ? AND jersey_id = ?').run(id, jerseyId).changes) > 0;
}

/* ---------- Home page shirts ---------- */

/** The shirts the site owner chose for the home page, most important first (may be empty). */
export function getHomeShirts(): number[] {
  const row = db.prepare("SELECT value FROM settings WHERE key = 'home_shirts'").get() as
    | { value: string }
    | undefined;
  if (!row) return [];
  const showcase = new Set(listJerseys(null).map((j) => j.id));
  // Shirts deleted (or moved out of the showcase) since they were chosen drop out.
  return (JSON.parse(row.value) as number[]).filter((id) => showcase.has(id));
}

/** Saves the home page shirts. Returns false if any of them isn't in the showcase. */
export function setHomeShirts(ids: number[]): boolean {
  const showcase = new Set(listJerseys(null).map((j) => j.id));
  if (!ids.every((id) => showcase.has(id))) return false;
  db.prepare(
    "INSERT INTO settings (key, value) VALUES ('home_shirts', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
  ).run(JSON.stringify(ids));
  return true;
}
