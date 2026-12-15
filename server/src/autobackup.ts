import { createReadStream, createWriteStream } from 'node:fs';
import { once } from 'node:events';
import { mkdir, readdir, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { Zip, ZipDeflate, ZipPassThrough } from 'fflate';
import { AUTO_BACKUP, UPLOADS_DIR } from './config.js';
import { db } from './db.js';

/**
 * Whole-site backups: a zip of the database and every photo, written to AUTO_BACKUP.dir.
 * To restore one, stop the app and unzip it into the data folder.
 */

const PREFIX = 'pg23-backup-';
const isBackup = (f: string) => f.startsWith(PREFIX) && f.endsWith('.zip');

export type BackupFile = { name: string; size: number; createdAt: string };

export async function listBackups(): Promise<BackupFile[]> {
  let names: string[] = [];
  try {
    names = (await readdir(AUTO_BACKUP.dir)).filter(isBackup);
  } catch {
    return [];
  }
  const files = await Promise.all(
    names.map(async (name) => {
      const s = await stat(path.join(AUTO_BACKUP.dir, name));
      return { name, size: s.size, createdAt: s.mtime.toISOString() };
    }),
  );
  return files.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

let running: Promise<BackupFile> | null = null;

/** Makes a backup now (or joins one already in progress), then removes the oldest extras. */
export function backupNow(): Promise<BackupFile> {
  running ??= makeBackup().finally(() => {
    running = null;
  });
  return running;
}

async function makeBackup(): Promise<BackupFile> {
  await mkdir(AUTO_BACKUP.dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 23);
  const name = `${PREFIX}${stamp}.zip`;
  const final = path.join(AUTO_BACKUP.dir, name);
  const partial = `${final}.partial`;
  // A consistent copy of the database, safe to take while the app is running.
  const dbCopy = path.join(AUTO_BACKUP.dir, `.snapshot-${stamp}.db`);
  db.prepare('VACUUM INTO ?').run(dbCopy);

  try {
    const out = createWriteStream(partial);
    const done = new Promise<void>((resolve, reject) => {
      out.on('finish', resolve);
      out.on('error', reject);
    });
    const state: { failed: Error | null; drain: Promise<unknown> | null } = { failed: null, drain: null };
    const zip = new Zip((err, chunk, final) => {
      if (err) {
        state.failed = err;
        out.destroy(err);
        return;
      }
      // Wait for the disk when it falls behind, so big photo folders aren't held in memory.
      if (!out.write(chunk)) state.drain ??= once(out, 'drain');
      if (final) out.end();
    });

    const add = async (file: string, nameInZip: string, compress: boolean) => {
      const entry = compress ? new ZipDeflate(nameInZip, { level: 6 }) : new ZipPassThrough(nameInZip);
      zip.add(entry);
      for await (const chunk of createReadStream(file)) {
        entry.push(chunk as Uint8Array);
        if (state.drain) {
          await state.drain;
          state.drain = null;
        }
        if (state.failed) throw state.failed;
      }
      entry.push(new Uint8Array(0), true);
    };

    await add(dbCopy, 'jerseys.db', true);
    for (const f of await readdir(UPLOADS_DIR)) {
      const full = path.join(UPLOADS_DIR, f);
      if ((await stat(full)).isFile()) await add(full, `uploads/${f}`, false); // photos are already compressed
    }
    zip.end();
    await done;
    if (state.failed) throw state.failed;
    await rename(partial, final);
  } catch (err) {
    await rm(partial, { force: true });
    throw err;
  } finally {
    await rm(dbCopy, { force: true });
  }

  for (const old of (await listBackups()).slice(AUTO_BACKUP.keep)) {
    await rm(path.join(AUTO_BACKUP.dir, old.name), { force: true });
  }
  const s = await stat(final);
  return { name, size: s.size, createdAt: s.mtime.toISOString() };
}

/** Backs up when the newest backup is older than the interval; checks again every few hours. */
export function startAutoBackups() {
  if (!AUTO_BACKUP.everyDays) return;
  const check = async () => {
    try {
      const [latest] = await listBackups();
      const age = latest ? Date.now() - Date.parse(latest.createdAt) : Infinity;
      if (age >= AUTO_BACKUP.everyDays * 86_400_000) {
        const made = await backupNow();
        console.log(`  Automatic backup saved: ${path.join(AUTO_BACKUP.dir, made.name)}`);
      }
    } catch (err) {
      console.error('  Automatic backup failed:', err);
    }
  };
  setTimeout(check, 30_000).unref(); // after start-up has settled
  setInterval(check, 6 * 3_600_000).unref();
}
