import { randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from './config.js';
import { getSessionUser, sessionVersion, type User } from './db.js';

const COOKIE = 'jersey_session';
const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

/** Hashes a password with scrypt and a random salt, stored as "scrypt$salt$hash". */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

// Checked against when an email is unknown, so a wrong email takes as long as a wrong password.
const DUMMY_SALT = randomBytes(16);
const DUMMY_HASH = `scrypt$${DUMMY_SALT.toString('hex')}$${scryptSync('x', DUMMY_SALT, 64).toString('hex')}`;

export async function verifyPassword(password: string, stored: string | undefined) {
  const [scheme, saltHex, hashHex] = (stored ?? DUMMY_HASH).split('$');
  if (scheme !== 'scrypt' || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = await scryptAsync(password, Buffer.from(saltHex, 'hex'), expected.length);
  return timingSafeEqual(actual, expected) && stored !== undefined;
}

export function signIn(res: Response, user: User) {
  const token = jwt.sign({ sub: String(user.id), v: sessionVersion(user.id) }, JWT_SECRET, {
    expiresIn: '30d',
  });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    // https-only when the site is served over https (online); on your own computer it's
    // plain http, where a secure cookie would never be sent back.
    secure: res.req.secure,
    maxAge: THIRTY_DAYS,
  });
}

export function signOut(res: Response) {
  res.clearCookie(COOKIE);
}

/** The logged-in user, if the request carries a valid session for an account that exists. */
export function currentUser(req: Request): User | undefined {
  const token = req.cookies?.[COOKIE];
  if (!token) return undefined;
  try {
    const { sub, v } = jwt.verify(token, JWT_SECRET) as { sub?: string; v?: number };
    return sub ? getSessionUser(Number(sub), v ?? 0) : undefined;
  } catch {
    return undefined;
  }
}

export function requireUser(req: Request, res: Response, next: NextFunction) {
  const user = currentUser(req);
  if (!user) {
    res.status(401).json({ error: 'Please log in to do that.' });
    return;
  }
  res.locals.user = user;
  next();
}

// Slows down password guessing and mass sign-ups: a limited number of tries per IP.
function limiter(max: number, windowMs: number) {
  const hits = new Map<string, { count: number; since: number }>();
  return {
    blocked(ip: string) {
      const entry = hits.get(ip);
      if (!entry) return false;
      if (Date.now() - entry.since > windowMs) {
        hits.delete(ip);
        return false;
      }
      return entry.count >= max;
    },
    hit(ip: string) {
      const entry = hits.get(ip);
      if (!entry || Date.now() - entry.since > windowMs) hits.set(ip, { count: 1, since: Date.now() });
      else entry.count++;
    },
    clear(ip: string) {
      hits.delete(ip);
    },
  };
}

/** Failed logins: 10 per 15 minutes. */
export const loginLimit = limiter(10, 15 * 60 * 1000);
/** Reset-link requests: 5 per 15 minutes. */
export const forgotLimit = limiter(5, 15 * 60 * 1000);
/** New accounts: 5 per hour. */
export const registerLimit = limiter(5, 60 * 60 * 1000);
