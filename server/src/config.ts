import { existsSync, mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(here, '..');

// Load server/.env if it exists (built into Node 22+, no extra package needed).
const envFile = path.join(SERVER_ROOT, '.env');
// Tests set their own settings, so they never touch your real data or send email.
if (existsSync(envFile) && process.env.NODE_ENV !== 'test') process.loadEnvFile(envFile);

export const IS_PROD = process.env.NODE_ENV === 'production';

/**
 * Set when the app runs behind another web server (a host such as Hostinger), so it reads
 * the visitor's real address and https from that server's X-Forwarded-* headers. Use the
 * number of proxies in front ("1"), "true", or an Express value such as "loopback".
 * Leave it unset when people connect to the app directly.
 */
const trust = (process.env.TRUST_PROXY ?? '').trim();
export const TRUST_PROXY: boolean | number | string =
  trust === '' || trust === 'false' ? false : trust === 'true' ? true : /^\d+$/.test(trust) ? Number(trust) : trust;
export const PORT = Number(process.env.PORT ?? 3001);

// Where the database and photos are kept. Set DATA_DIR to use another folder (e.g. for testing).
export const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(SERVER_ROOT, 'data'));
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
export const DB_FILE = path.join(DATA_DIR, 'jerseys.db');
export const CLIENT_DIST = path.resolve(SERVER_ROOT, '..', 'client', 'dist');
mkdirSync(UPLOADS_DIR, { recursive: true });

// Without a configured secret, logins only last until the server restarts.
export const JWT_SECRET = process.env.JWT_SECRET || randomBytes(32).toString('hex');
export const USING_RANDOM_SECRET = !process.env.JWT_SECRET;

// The address people open the app at, used to build links in emails.
export const APP_URL = (
  process.env.APP_URL || (IS_PROD ? `http://localhost:${PORT}` : 'http://localhost:5173')
).replace(/\/+$/, '');

// Outgoing email (for password reset links). Without SMTP_HOST, links are printed in the terminal.
export const SMTP = {
  host: process.env.SMTP_HOST || '',
  port: Number(process.env.SMTP_PORT || 587),
  user: process.env.SMTP_USER || '',
  // Google shows App Passwords in groups of four ("abcd efgh ..."); the spaces aren't part of it.
  pass: (process.env.SMTP_PASS || '').replace(/\s+/g, ''),
  from: process.env.MAIL_FROM || process.env.SMTP_USER || '',
};
// Needs a password too when a user name is set, so a half-filled .env keeps the terminal fallback.
export const EMAIL_ENABLED = !!SMTP.host && (!SMTP.user || !!SMTP.pass);

// Automatic backups of everything (database + photos), as zip files.
const days = Number(process.env.BACKUP_EVERY_DAYS ?? 7);
export const AUTO_BACKUP = {
  /** 0 turns automatic backups off. */
  everyDays: Number.isFinite(days) && days > 0 ? days : 0,
  keep: Math.max(1, Number(process.env.BACKUP_KEEP ?? 5) || 5),
  dir: path.resolve(process.env.BACKUP_DIR || path.join(DATA_DIR, 'backups')),
};
