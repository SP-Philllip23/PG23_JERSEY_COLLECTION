import { timingSafeEqual, createHash } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { JWT_SECRET, OWNER_PASSWORD } from './config.js';

const COOKIE = 'jersey_owner';
const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;

const digest = (s: string) => createHash('sha256').update(s).digest();

export function passwordMatches(attempt: string): boolean {
  return timingSafeEqual(digest(attempt), digest(OWNER_PASSWORD));
}

export function signIn(res: Response) {
  const token = jwt.sign({ role: 'owner' }, JWT_SECRET, { expiresIn: '30d' });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    // The app runs on your own computer over plain http, so the cookie can't be https-only.
    secure: false,
    maxAge: THIRTY_DAYS,
  });
}

export function signOut(res: Response) {
  res.clearCookie(COOKIE);
}

export function isOwner(req: Request): boolean {
  const token = req.cookies?.[COOKIE];
  if (!token) return false;
  try {
    jwt.verify(token, JWT_SECRET);
    return true;
  } catch {
    return false;
  }
}

export function requireOwner(req: Request, res: Response, next: NextFunction) {
  if (isOwner(req)) return next();
  res.status(401).json({ error: 'Please log in as the owner to do that.' });
}

// Slows down password guessing: max 10 failed attempts per 15 minutes per IP.
const failures = new Map<string, { count: number; since: number }>();
export function tooManyAttempts(ip: string): boolean {
  const entry = failures.get(ip);
  if (!entry) return false;
  if (Date.now() - entry.since > 15 * 60 * 1000) {
    failures.delete(ip);
    return false;
  }
  return entry.count >= 10;
}
export function recordFailure(ip: string) {
  const entry = failures.get(ip);
  if (!entry) failures.set(ip, { count: 1, since: Date.now() });
  else entry.count++;
}
export function clearFailures(ip: string) {
  failures.delete(ip);
}
