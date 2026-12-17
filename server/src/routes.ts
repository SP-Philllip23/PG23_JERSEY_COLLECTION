import { backupNow, listBackups } from './autobackup.js';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { Router, type Request, type Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import {
  currentUser,
  forgotLimit,
  hashPassword,
  loginLimit,
  registerLimit,
  requireUser,
  signIn,
  signOut,
  verifyPassword,
} from './auth.js';
import { APP_URL, AUTO_BACKUP, EMAIL_ENABLED, UPLOADS_DIR } from './config.js';
import { buildBackup, importJerseys, restoreBackup } from './backup.js';
import * as store from './db.js';
import { sendEmailChangeEmail, sendResetEmail } from './mail.js';
import {
  changeEmailSchema,
  changePasswordSchema,
  deleteAccountSchema,
  forgotSchema,
  goalSchema,
  jerseyPatchSchema,
  jerseySchema,
  loginSchema,
  memorySchema,
  profileSchema,
  publicProfileSchema,
  registerSchema,
  resetSchema,
  tokenSchema,
  wishPatchSchema,
  wishSchema,
} from './validation.js';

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

/** Price paid is private: only the jersey's owner sees it. */
type JerseyView = store.Jersey & { likes: number; likedByMe: boolean };

/**
 * Prepares jerseys for whoever is looking: adds like counts, and hides what the shirt cost
 * and is worth from everyone but its owner.
 */
function present(jerseys: store.Jersey[], user: store.User | undefined): JerseyView[] {
  const { counts, mine } = store.likeInfo(
    jerseys.map((j) => j.id),
    user?.id,
  );
  return jerseys.map((j) => {
    const own = !!user && j.userId === user.id;
    return {
      ...j,
      ...(own ? {} : { pricePaid: null, estimatedValue: null }),
      likes: counts.get(j.id) ?? 0,
      likedByMe: mine.has(j.id),
    };
  });
}

const forViewer = (jersey: store.Jersey, user: store.User | undefined) => present([jersey], user)[0];

/** Loads a jersey for a write, answering 404 unless it belongs to the logged-in user. */
function ownJersey(req: Request, res: Response): store.Jersey | undefined {
  const id = idParam(req, res);
  if (!id) return undefined;
  const jersey = store.getJersey(id);
  if (!jersey || jersey.userId !== (res.locals.user as store.User).id) {
    res.status(404).json({ error: 'Jersey not found in your collection' });
    return undefined;
  }
  return jersey;
}

/* ---------- Accounts ---------- */

api.get('/auth/me', (req, res) => {
  res.json({ user: currentUser(req) ?? null });
});

api.patch('/auth/me', requireUser, (req, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  res.json({ user: store.updateUserName((res.locals.user as store.User).id, parsed.data.name) });
});

// Profile pictures arrive already cropped and resized by the browser, so 5 MB is plenty.
const avatarUpload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (_req, file, cb) => cb(null, `avatar-${randomUUID()}${IMAGE_TYPES[file.mimetype]}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => cb(null, file.mimetype in IMAGE_TYPES),
});

api.post('/auth/me/avatar', requireUser, avatarUpload.single('avatar'), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Choose a JPG, PNG, WebP, AVIF or GIF image.' });
    return;
  }
  const user = res.locals.user as store.User;
  const old = store.setAvatar(user.id, req.file.filename);
  if (old) await removeFiles([old]);
  res.json({ user: store.getUser(user.id) });
});

api.delete('/auth/me/avatar', requireUser, async (_req, res) => {
  const user = res.locals.user as store.User;
  const old = store.setAvatar(user.id, null);
  if (old) await removeFiles([old]);
  res.json({ user: store.getUser(user.id) });
});

// Cover pictures are shrunk by the browser too, but are wider, so they get a little more room.
const coverUpload = multer({
  storage: multer.diskStorage({
    destination: UPLOADS_DIR,
    filename: (_req, file, cb) => cb(null, `cover-${randomUUID()}${IMAGE_TYPES[file.mimetype]}`),
  }),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => cb(null, file.mimetype in IMAGE_TYPES),
});

api.post('/auth/me/cover', requireUser, coverUpload.single('cover'), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Choose a JPG, PNG, WebP, AVIF or GIF image.' });
    return;
  }
  const user = res.locals.user as store.User;
  const old = store.setCover(user.id, req.file.filename);
  if (old) await removeFiles([old]);
  res.json({ user: store.getUser(user.id) });
});

api.delete('/auth/me/cover', requireUser, async (_req, res) => {
  const user = res.locals.user as store.User;
  const old = store.setCover(user.id, null);
  if (old) await removeFiles([old]);
  res.json({ user: store.getUser(user.id) });
});

api.post('/auth/me/password', requireUser, async (req, res) => {
  const ip = req.ip ?? 'unknown';
  if (loginLimit.blocked(ip)) {
    res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
    return;
  }
  const parsed = changePasswordSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  const user = res.locals.user as store.User;
  const stored = store.findUserByEmail(user.email)?.passwordHash;
  if (!(await verifyPassword(parsed.data.currentPassword, stored))) {
    loginLimit.hit(ip);
    res.status(400).json({ error: 'Your current password isn’t right.' });
    return;
  }
  // Logs out every other device; this one gets a fresh session straight away.
  store.setPassword(user.id, await hashPassword(parsed.data.newPassword));
  signIn(res, user);
  res.json({ user });
});

api.post('/auth/me/email', requireUser, async (req, res) => {
  const ip = req.ip ?? 'unknown';
  if (loginLimit.blocked(ip)) {
    res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
    return;
  }
  const parsed = changeEmailSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  const user = res.locals.user as store.User;
  const { newEmail, password } = parsed.data;
  if (!(await verifyPassword(password, store.findUserByEmail(user.email)?.passwordHash))) {
    loginLimit.hit(ip);
    res.status(400).json({ error: 'That password isn’t right.' });
    return;
  }
  if (newEmail === user.email) {
    res.status(400).json({ error: 'That’s already your email address.' });
    return;
  }
  if (store.emailTaken(newEmail, user.id)) {
    res.status(409).json({ error: 'Another account already uses that email address.' });
    return;
  }
  const token = randomBytes(32).toString('hex');
  store.requestEmailChange(user.id, newEmail, sha256(token), Date.now() + ONE_HOUR);
  try {
    await sendEmailChangeEmail(newEmail, user.name, `${APP_URL}/confirm-email?token=${token}`);
  } catch (err) {
    console.error('Could not send the confirmation email:', err);
    store.cancelEmailChange(user.id);
    res.status(502).json({ error: 'We couldn’t send the email just now. Please try again later.' });
    return;
  }
  res.json({ user: store.getUser(user.id), emailEnabled: EMAIL_ENABLED });
});

api.delete('/auth/me/email', requireUser, (_req, res) => {
  const user = res.locals.user as store.User;
  store.cancelEmailChange(user.id);
  res.json({ user: store.getUser(user.id) });
});

// Works whether or not the person is logged in on the device where they open the link.
api.post('/auth/email/confirm', (req, res) => {
  const parsed = tokenSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  const result = store.confirmEmailChange(sha256(parsed.data.token));
  if (result === 'taken') {
    res.status(409).json({ error: 'Another account started using that email first, so the change was cancelled.' });
  } else if (!result) {
    res.status(400).json({ error: 'This link has expired or was already used.' });
  } else {
    res.json({ email: result.email });
  }
});

api.delete('/auth/me', requireUser, async (req, res) => {
  const ip = req.ip ?? 'unknown';
  if (loginLimit.blocked(ip)) {
    res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
    return;
  }
  const parsed = deleteAccountSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  const user = res.locals.user as store.User;
  const stored = store.findUserByEmail(user.email)?.passwordHash;
  if (!(await verifyPassword(parsed.data.password, stored))) {
    loginLimit.hit(ip);
    res.status(400).json({ error: 'That password isn’t right.' });
    return;
  }
  await removeFiles(store.deleteUser(user.id));
  signOut(res);
  res.json({ user: null });
});

api.post('/auth/register', async (req, res) => {
  const ip = req.ip ?? 'unknown';
  if (registerLimit.blocked(ip)) {
    res.status(429).json({ error: 'Too many new accounts from here. Try again later.' });
    return;
  }
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  const { name, email, password } = parsed.data;
  const user = store.createUser(name, email, await hashPassword(password));
  if (!user) {
    res.status(409).json({ error: 'An account with that email already exists. Try logging in.' });
    return;
  }
  registerLimit.hit(ip);
  signIn(res, user);
  res.status(201).json({ user });
});

api.post('/auth/login', async (req, res) => {
  const ip = req.ip ?? 'unknown';
  if (loginLimit.blocked(ip)) {
    res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
    return;
  }
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  const found = store.findUserByEmail(parsed.data.email);
  if (!(await verifyPassword(parsed.data.password, found?.passwordHash)) || !found) {
    loginLimit.hit(ip);
    res.status(401).json({ error: 'Wrong email or password.' });
    return;
  }
  loginLimit.clear(ip);
  const { passwordHash: _, ...user } = found;
  signIn(res, user);
  res.json({ user });
});

/* ---------- Forgotten passwords ---------- */

const ONE_HOUR = 60 * 60 * 1000;
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

// Always gives the same answer, so nobody can use it to find out which emails have accounts.
api.post('/auth/forgot', async (req, res) => {
  const ip = req.ip ?? 'unknown';
  if (forgotLimit.blocked(ip)) {
    res.status(429).json({ error: 'Too many reset requests. Try again in 15 minutes.' });
    return;
  }
  forgotLimit.hit(ip);
  const parsed = forgotSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  const user = store.findUserByEmail(parsed.data.email);
  if (user) {
    // Only a hash of the token is stored, so a copy of the database can't be used to reset.
    const token = randomBytes(32).toString('hex');
    store.saveResetToken(user.id, sha256(token), Date.now() + ONE_HOUR);
    try {
      await sendResetEmail(user.email, user.name, `${APP_URL}/reset-password?token=${token}`);
    } catch (err) {
      console.error('Could not send the reset email:', err);
      res.status(502).json({ error: 'We couldn’t send the email just now. Please try again later.' });
      return;
    }
  }
  res.json({ ok: true, emailEnabled: EMAIL_ENABLED });
});

api.get('/auth/reset/:token', (req, res) => {
  const user = /^[0-9a-f]{64}$/.test(req.params.token)
    ? store.userForResetToken(sha256(req.params.token))
    : undefined;
  res.json({ valid: !!user });
});

api.post('/auth/reset', async (req, res) => {
  const parsed = resetSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  const user = store.userForResetToken(sha256(parsed.data.token));
  if (!user) {
    res.status(400).json({ error: 'This reset link has expired or was already used. Ask for a new one.' });
    return;
  }
  store.setPassword(user.id, await hashPassword(parsed.data.password));
  signIn(res, user);
  res.json({ user });
});

api.post('/auth/logout', (_req, res) => {
  signOut(res);
  res.json({ user: null });
});

/* ---------- Jerseys ---------- */

// ?scope=mine lists the logged-in user's collection; otherwise the site owner's showcase.
api.get('/jerseys', (req, res) => {
  const user = currentUser(req);
  if (req.query.scope === 'mine') {
    if (!user) {
      res.status(401).json({ error: 'Please log in to see your collection.' });
      return;
    }
    res.json(present(store.listJerseys(user.id), user));
    return;
  }
  res.json(present(store.listJerseys(null), user));
});

api.get('/jerseys/:id', (req, res) => {
  const id = idParam(req, res);
  if (!id) return;
  const jersey = store.getJersey(id);
  if (!jersey) res.status(404).json({ error: 'Jersey not found' });
  else res.json(forViewer(jersey, currentUser(req)));
});

api.post('/jerseys', requireUser, (req, res) => {
  const parsed = jerseySchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  const user = res.locals.user as store.User;
  res.status(201).json(forViewer(store.createJersey(parsed.data as store.JerseyInput, user.id), user));
});

api.put('/jerseys/:id', requireUser, (req, res) => {
  const jersey = ownJersey(req, res);
  if (!jersey) return;
  const parsed = jerseyPatchSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  res.json(forViewer(store.updateJersey(jersey.id, parsed.data as Partial<store.JerseyInput>)!, res.locals.user));
});

api.delete('/jerseys/:id', requireUser, async (req, res) => {
  const jersey = ownJersey(req, res);
  if (!jersey) return;
  await removeFiles(store.deleteJersey(jersey.id) ?? []);
  res.status(204).end();
});

api.delete('/samples', requireUser, (_req, res) => {
  res.json({ deleted: store.deleteSamples((res.locals.user as store.User).id) });
});

/* ---------- Photos ---------- */

api.post('/jerseys/:id/photos', requireUser, upload.array('photos', 12), async (req, res) => {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  const jersey = ownJersey(req, res);
  if (!jersey) {
    await removeFiles(files.map((f) => f.filename));
    return;
  }
  const id = jersey.id;
  if (files.length === 0) {
    res.status(400).json({ error: 'Choose at least one JPG, PNG, WebP, AVIF or GIF image.' });
    return;
  }
  store.addPhotos(
    id,
    files.map((f) => f.filename),
  );
  res.status(201).json(forViewer(store.getJersey(id)!, res.locals.user));
});

api.delete('/jerseys/:id/photos/:photoId', requireUser, async (req, res) => {
  const id = ownJersey(req, res)?.id;
  const photoId = id && idParam(req, res, 'photoId');
  if (!id || !photoId) return;
  const file = store.deletePhoto(id, photoId);
  if (!file) {
    res.status(404).json({ error: 'Photo not found' });
    return;
  }
  await removeFiles([file]);
  res.json(forViewer(store.getJersey(id)!, res.locals.user));
});

api.post('/jerseys/:id/photos/:photoId/cover', requireUser, (req, res) => {
  const id = ownJersey(req, res)?.id;
  const photoId = id && idParam(req, res, 'photoId');
  if (!id || !photoId) return;
  if (!store.makeCover(id, photoId)) res.status(404).json({ error: 'Photo not found' });
  else res.json(forViewer(store.getJersey(id)!, res.locals.user));
});

/* ---------- Wishlist (private to each user) ---------- */

api.get('/wishlist', requireUser, (_req, res) => {
  res.json(store.listWishes((res.locals.user as store.User).id));
});

api.get('/wishlist/:id', requireUser, (req, res) => {
  const id = idParam(req, res);
  if (!id) return;
  const wish = store.getWish((res.locals.user as store.User).id, id);
  if (!wish) res.status(404).json({ error: 'That wish isn’t on your list' });
  else res.json(wish);
});

api.post('/wishlist', requireUser, (req, res) => {
  const parsed = wishSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  res.status(201).json(store.createWish((res.locals.user as store.User).id, parsed.data as store.WishInput));
});

api.put('/wishlist/:id', requireUser, (req, res) => {
  const id = idParam(req, res);
  if (!id) return;
  const parsed = wishPatchSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  const wish = store.updateWish((res.locals.user as store.User).id, id, parsed.data as Partial<store.WishInput>);
  if (!wish) res.status(404).json({ error: 'That wish isn’t on your list' });
  else res.json(wish);
});

api.delete('/wishlist/:id', requireUser, (req, res) => {
  const id = idParam(req, res);
  if (!id) return;
  if (!store.deleteWish((res.locals.user as store.User).id, id)) {
    res.status(404).json({ error: 'That wish isn’t on your list' });
    return;
  }
  res.status(204).end();
});

/* ---------- Backup, restore and spreadsheet import ---------- */

api.get('/backup', requireUser, async (_req, res) => {
  const zip = await buildBackup(res.locals.user as store.User);
  const date = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="pg23-backup-${date}.zip"`);
  res.setHeader('Cache-Control', 'no-store');
  res.end(Buffer.from(zip));
});

const backupUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 300 * 1024 * 1024, files: 1 },
});

api.post('/restore', requireUser, backupUpload.single('backup'), async (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: 'Choose a backup file (.zip) to restore.' });
    return;
  }
  try {
    res.json(await restoreBackup(res.locals.user as store.User, new Uint8Array(req.file.buffer)));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

api.post('/jerseys/import', requireUser, (req, res) => {
  const rows = (req.body as { jerseys?: unknown })?.jerseys;
  if (!Array.isArray(rows) || rows.length === 0) {
    res.status(400).json({ error: 'There are no rows to import.' });
    return;
  }
  if (rows.length > 2000) {
    res.status(400).json({ error: 'That’s more than 2,000 rows. Split the file and import it in parts.' });
    return;
  }
  res.json(importJerseys(res.locals.user as store.User, rows));
});

/* ---------- Public collections (opt-in) ---------- */

api.put('/auth/me/public', requireUser, (req, res) => {
  const parsed = publicProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    // These messages are written for people, so send them without the field name.
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid input' });
    return;
  }
  const user = res.locals.user as store.User;
  const { isPublic, handle, bio } = parsed.data;
  if (handle && store.handleTaken(handle, user.id)) {
    res.status(409).json({ error: 'That link name is taken. Try another one.' });
    return;
  }
  res.json({ user: store.updatePublicProfile(user.id, { isPublic, handle, bio: bio ?? null }) });
});

api.get('/members', (_req, res) => {
  res.json(store.listPublicMembers());
});

api.get('/u/:handle', (req, res) => {
  const member = store.getPublicMember(req.params.handle.toLowerCase());
  if (!member) {
    res.status(404).json({ error: 'There’s no public collection with that name.' });
    return;
  }
  const { userId, ...profile } = member;
  const viewer = currentUser(req);
  res.json({ ...profile, jerseys: present(store.listJerseys(userId), viewer) });
});

/* ---------- Likes ---------- */

// Members can like shirts on public pages (not their own).
async function like(req: Request, res: Response, liked: boolean) {
  const id = idParam(req, res);
  if (!id) return;
  const user = res.locals.user as store.User;
  const jersey = store.getJersey(id);
  if (!jersey || !store.isJerseyPublic(jersey)) {
    res.status(404).json({ error: 'Jersey not found' });
    return;
  }
  if (jersey.userId === user.id) {
    res.status(400).json({ error: 'You can’t like your own shirt.' });
    return;
  }
  store.setLike(user.id, id, liked);
  const { likes, likedByMe } = forViewer(jersey, user);
  res.json({ likes, likedByMe });
}
api.post('/jerseys/:id/like', requireUser, (req, res) => like(req, res, true));
api.delete('/jerseys/:id/like', requireUser, (req, res) => like(req, res, false));

/* ---------- Collection goals ---------- */

const goalInput = (d: z.infer<typeof goalSchema>): store.GoalInput => ({
  // An unnamed goal gets a name from what it covers, e.g. "Manchester United home shirts".
  title: d.title ?? `${d.club}${d.kitType ? ` ${d.kitType.toLowerCase()}` : ''} shirts`,
  club: d.club,
  kitType: d.kitType ?? null,
  fromYear: d.fromYear,
  toYear: d.toYear,
  seasonStyle: d.seasonStyle,
});

api.get('/goals', requireUser, (_req, res) => {
  res.json(store.listGoals((res.locals.user as store.User).id));
});

api.post('/goals', requireUser, (req, res) => {
  const parsed = goalSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  const user = res.locals.user as store.User;
  if (store.listGoals(user.id).length >= 50) {
    res.status(400).json({ error: 'You can have up to 50 goals.' });
    return;
  }
  res.status(201).json(store.createGoal(user.id, goalInput(parsed.data)));
});

api.put('/goals/:id', requireUser, (req, res) => {
  const id = idParam(req, res);
  if (!id) return;
  const parsed = goalSchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  const goal = store.updateGoal((res.locals.user as store.User).id, id, goalInput(parsed.data));
  if (!goal) res.status(404).json({ error: 'Goal not found' });
  else res.json(goal);
});

api.delete('/goals/:id', requireUser, (req, res) => {
  const id = idParam(req, res);
  if (!id) return;
  if (store.deleteGoal((res.locals.user as store.User).id, id)) res.status(204).end();
  else res.status(404).json({ error: 'Goal not found' });
});

/* ---------- Matchday memories ---------- */

const memoryInput = (d: z.infer<typeof memorySchema>): store.MemoryInput => ({
  matchDate: d.matchDate,
  opponent: d.opponent,
  competition: d.competition ?? null,
  venue: d.venue ?? null,
  scoreFor: d.scoreFor ?? null,
  scoreAgainst: d.scoreAgainst ?? null,
  attended: d.attended,
  note: d.note ?? null,
});

// Anyone who can open a jersey can read its memories; only its owner can change them.
api.get('/jerseys/:id/memories', (req, res) => {
  const id = idParam(req, res);
  if (!id) return;
  if (!store.getJersey(id)) {
    res.status(404).json({ error: 'Jersey not found' });
    return;
  }
  res.json(store.listMemories(id));
});

api.post('/jerseys/:id/memories', requireUser, (req, res) => {
  const jersey = ownJersey(req, res);
  if (!jersey) return;
  const parsed = memorySchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  if (store.listMemories(jersey.id).length >= 200) {
    res.status(400).json({ error: 'A shirt can have up to 200 memories.' });
    return;
  }
  res.status(201).json(store.createMemory(jersey.id, memoryInput(parsed.data)));
});

api.put('/jerseys/:id/memories/:memoryId', requireUser, (req, res) => {
  const jersey = ownJersey(req, res);
  if (!jersey) return;
  const memoryId = Number(req.params.memoryId);
  const parsed = memorySchema.safeParse(req.body);
  if (!parsed.success) return badRequest(res, parsed.error);
  const memory = Number.isInteger(memoryId) && store.updateMemory(jersey.id, memoryId, memoryInput(parsed.data));
  if (!memory) res.status(404).json({ error: 'Memory not found' });
  else res.json(memory);
});

api.delete('/jerseys/:id/memories/:memoryId', requireUser, (req, res) => {
  const jersey = ownJersey(req, res);
  if (!jersey) return;
  if (store.deleteMemory(jersey.id, Number(req.params.memoryId))) res.status(204).end();
  else res.status(404).json({ error: 'Memory not found' });
});

/* ---------- Automatic backups (site owner) ---------- */

function requireOwner(_req: Request, res: Response, next: () => void) {
  if ((res.locals.user as store.User).role !== 'owner') {
    res.status(403).json({ error: 'Only the site owner can do that.' });
    return;
  }
  next();
}

const backupStatus = async () => ({
  everyDays: AUTO_BACKUP.everyDays,
  keep: AUTO_BACKUP.keep,
  folder: AUTO_BACKUP.dir,
  backups: await listBackups(),
});

api.get('/auto-backups', requireUser, requireOwner, async (_req, res) => {
  res.json(await backupStatus());
});

api.post('/auto-backups', requireUser, requireOwner, async (_req, res) => {
  try {
    await backupNow();
    res.json(await backupStatus());
  } catch (err) {
    console.error('Backup failed:', err);
    res.status(500).json({ error: 'The backup couldn’t be saved. Check the backup folder and try again.' });
  }
});

/* ---------- Home page shirts (chosen by the site owner) ---------- */

api.get('/home-shirts', (_req, res) => {
  res.json({ ids: store.getHomeShirts() });
});

const homeShirtsSchema = z.object({
  ids: z.array(z.number().int().positive()).max(5, 'Pick up to 5 shirts.'),
});

api.put('/home-shirts', requireUser, requireOwner, (req, res) => {
  const parsed = homeShirtsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }
  const ids = [...new Set(parsed.data.ids)];
  if (!store.setHomeShirts(ids)) {
    res.status(400).json({ error: 'Only shirts in your showcase can go on the home page.' });
    return;
  }
  res.json({ ids });
});

api.get('/popular', (req, res) => {
  const viewer = currentUser(req);
  const top = store.mostLiked(8);
  const shown = present(
    top.map((t) => t.jersey),
    viewer,
  );
  res.json(shown.map((jersey, i) => ({ jersey, owner: top[i].owner })));
});
