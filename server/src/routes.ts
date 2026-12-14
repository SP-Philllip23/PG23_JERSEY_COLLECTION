import { randomUUID } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { Router, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  clearFailures,
  isOwner,
  passwordMatches,
  recordFailure,
  requireOwner,
  signIn,
  signOut,
  tooManyAttempts,
} from './auth.js';
import { USING_DEFAULT_PASSWORD, UPLOADS_DIR } from './config.js';
import * as store from './db.js';
import { jerseyPatchSchema, jerseySchema } from './validation.js';

export const api = Router();

const IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/avif': '.avif',
  'image/gif': '.gif',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (_req, file, cb) => cb(null, randomUUID() + IMAGE_TYPES[file.mimetype]),
  }),
  limits: { fileSize: 15 * 1024 * 1024, files: 12 },
  fileFilter: (_req, file, cb) => cb(null, file.mimetype in IMAGE_TYPES),
});

const removeFiles = (names: string[]) =>
  Promise.all(names.map((n) => unlink(path.join(UPLOADS_DIR, n)).catch(() => undefined)));

function idParam(req: Request, res: Response, name = 'id'): number | undefined {
  const id = Number(req.params[name]);
  if (Number.isInteger(id) && id > 0) return id;
  res.status(400).json({ error: 'Invalid id' });
  return undefined;
}

function badRequest(res: Response, error: z.ZodError) {
  const issue = error.issues[0];
  res.status(400).json({
    error: issue ? `${issue.path.join('.') || 'input'}: ${issue.message}` : 'Invalid input',
  });
}

/* ---------- Owner session ---------- */

api.get('/auth/me', (req, res) => {
  res.json({ owner: isOwner(req), defaultPassword: USING_DEFAULT_PASSWORD });
});

api.post('/auth/login', (req, res) => {
  const ip = req.ip ?? 'unknown';
  if (tooManyAttempts(ip)) {
    res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
    return;
  }
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!passwordMatches(password)) {
    recordFailure(ip);
    res.status(401).json({ error: 'Wrong password.' });
    return;
  }
  clearFailures(ip);
  signIn(res);
  res.json({ owner: true });
});

api.post('/auth/logout', (_req, res) => {
  signOut(res);
  res.json({ owner: false });
});

/* ---------- Jerseys ---------- */

api.get('/jerseys', (_req, res) => {
  res.json(store.listJerseys());
});

api.get('/jerseys/:id', (req, res) => {
  const id = idParam(req, res);
  if (!id) return;
  const jersey = store.getJersey(id);
  if (!jersey) res.status(404).json({ error: 'Jersey not found' });
  else res.json(jersey);
});

api.post('/jerseys', requireOwner, (req, res) => {
  const parsed = jerseySchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  res.status(201).json(store.createJersey(parsed.data as store.JerseyInput));
});

api.put('/jerseys/:id', requireOwner, (req, res) => {
  const id = idParam(req, res);
  if (!id) return;
  const parsed = jerseyPatchSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  const jersey = store.updateJersey(id, parsed.data as Partial<store.JerseyInput>);
  if (!jersey) res.status(404).json({ error: 'Jersey not found' });
  else res.json(jersey);
});

api.delete('/jerseys/:id', requireOwner, async (req, res) => {
  const id = idParam(req, res);
  if (!id) return;
  const files = store.deleteJersey(id);
  if (!files) {
    res.status(404).json({ error: 'Jersey not found' });
    return;
  }
  await removeFiles(files);
  res.status(204).end();
});

api.delete('/samples', requireOwner, (_req, res) => {
  res.json({ deleted: store.deleteSamples() });
});

/* ---------- Photos ---------- */

api.post('/jerseys/:id/photos', requireOwner, upload.array('photos', 12), async (req, res) => {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  const id = idParam(req, res);
  if (!id || !store.getJersey(id)) {
    await removeFiles(files.map((f) => f.filename));
    if (id) res.status(404).json({ error: 'Jersey not found' });
    return;
  }
  if (files.length === 0) {
    res.status(400).json({ error: 'Choose at least one JPG, PNG, WebP, AVIF or GIF image.' });
    return;
  }
  store.addPhotos(
    id,
    files.map((f) => f.filename),
  );
  res.status(201).json(store.getJersey(id));
});

api.delete('/jerseys/:id/photos/:photoId', requireOwner, async (req, res) => {
  const id = idParam(req, res);
  const photoId = id && idParam(req, res, 'photoId');
  if (!id || !photoId) return;
  const file = store.deletePhoto(id, photoId);
  if (!file) {
    res.status(404).json({ error: 'Photo not found' });
    return;
  }
  await removeFiles([file]);
  res.json(store.getJersey(id));
});

api.post('/jerseys/:id/photos/:photoId/cover', requireOwner, (req, res) => {
  const id = idParam(req, res);
  const photoId = id && idParam(req, res, 'photoId');
  if (!id || !photoId) return;
  if (!store.makeCover(id, photoId)) res.status(404).json({ error: 'Photo not found' });
  else res.json(store.getJersey(id));
});
