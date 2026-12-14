import { existsSync, mkdirSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const SERVER_ROOT = path.resolve(here, '..');

// Load server/.env if it exists (built into Node 22+, no extra package needed).
const envFile = path.join(SERVER_ROOT, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

export const IS_PROD = process.env.NODE_ENV === 'production';
export const PORT = Number(process.env.PORT ?? 3001);

export const DATA_DIR = path.join(SERVER_ROOT, 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
export const DB_FILE = path.join(DATA_DIR, 'jerseys.db');
export const CLIENT_DIST = path.resolve(SERVER_ROOT, '..', 'client', 'dist');
mkdirSync(UPLOADS_DIR, { recursive: true });

const DEFAULT_PASSWORD = 'change-me';
export const OWNER_PASSWORD = process.env.OWNER_PASSWORD || DEFAULT_PASSWORD;
export const USING_DEFAULT_PASSWORD = OWNER_PASSWORD === DEFAULT_PASSWORD;

// Without a configured secret, logins only last until the server restarts.
export const JWT_SECRET = process.env.JWT_SECRET || randomBytes(32).toString('hex');
