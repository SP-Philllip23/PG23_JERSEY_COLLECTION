/**
 * End-to-end checks of the API, run against a throwaway data folder.
 * Run with: npm test
 */
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { unzipSync } from 'fflate';

// Settings must be in place before the app (and its database) is loaded.
const dataDir = mkdtempSync(path.join(tmpdir(), 'pg23-test-'));
const backupDir = path.join(dataDir, 'auto-backups');
Object.assign(process.env, {
  NODE_ENV: 'test',
  DATA_DIR: dataDir,
  BACKUP_DIR: backupDir,
  BACKUP_KEEP: '2',
  JWT_SECRET: 'test-secret',
  SMTP_HOST: '',
});

let base = '';
let close = () => {};

before(async () => {
  const { app } = await import('../src/app.js');
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  close = () => server.close();
});

after(() => {
  close();
  // The database stays open until the process ends, so cleanup is best effort.
  try {
    rmSync(dataDir, { recursive: true, force: true });
  } catch {}
});

/** A browser-like client that keeps its login cookie. */
function client() {
  let cookie = '';
  return async (method: string, url: string, body?: unknown) => {
    const isForm = body instanceof FormData;
    const res = await fetch(base + url, {
      method,
      headers: {
        ...(body !== undefined && !isForm ? { 'Content-Type': 'application/json' } : {}),
        ...(cookie ? { Cookie: cookie } : {}),
      },
      body: isForm ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const text = await res.text();
    let data: any = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    return { status: res.status, data };
  };
}

const shirt = (extra: object = {}) => ({
  club: 'Manchester United',
  season: '2007/08',
  kitType: 'Home',
  condition: 'Mint',
  version: 'Authentic',
  signed: false,
  favorite: false,
  primaryColor: '#da291c',
  secondaryColor: '#ffffff',
  playerName: 'Ronaldo',
  playerNumber: '7',
  ...extra,
});

const alice = client(); // first account: site owner
const bob = client();
const carol = client();
const anon = client();
let alicesShirt = 0;
let carolsShirt = 0;

describe('accounts', () => {
  test('the first account becomes the site owner', async () => {
    const r = await alice('POST', '/auth/register', { name: 'Alice', email: 'alice@example.com', password: 'secret123' });
    assert.equal(r.status, 201);
    assert.equal(r.data.user.role, 'owner');
  });

  test('later accounts are members', async () => {
    const b = await bob('POST', '/auth/register', { name: 'Bob', email: 'bob@example.com', password: 'secret123' });
    assert.equal(b.data.user.role, 'member');
    const c = await carol('POST', '/auth/register', { name: 'Carol', email: 'carol@example.com', password: 'secret123' });
    assert.equal(c.data.user.role, 'member');
  });

  test('weak passwords and taken emails are refused', async () => {
    const weak = await anon('POST', '/auth/register', { name: 'X', email: 'x@example.com', password: 'short' });
    assert.equal(weak.status, 400);
    const taken = await anon('POST', '/auth/register', { name: 'X', email: 'ALICE@example.com', password: 'secret123' });
    assert.equal(taken.status, 409);
  });

  test('a wrong password does not log in', async () => {
    const r = await anon('POST', '/auth/login', { email: 'alice@example.com', password: 'wrong-pass1' });
    assert.equal(r.status, 401);
  });
});

describe('jerseys', () => {
  test('a member can add a jersey with a price and an estimated value', async () => {
    const r = await alice('POST', '/jerseys', shirt({ pricePaid: 80, estimatedValue: 200 }));
    assert.equal(r.status, 201);
    assert.equal(r.data.pricePaid, 80);
    assert.equal(r.data.estimatedValue, 200);
    assert.equal(r.data.likes, 0);
    alicesShirt = r.data.id;
  });

  test('club and season are required', async () => {
    const r = await alice('POST', '/jerseys', shirt({ club: '' }));
    assert.equal(r.status, 400);
  });

  test('price and value are hidden from everyone but the owner', async () => {
    for (const viewer of [anon, bob]) {
      const r = await viewer('GET', `/jerseys/${alicesShirt}`);
      assert.equal(r.data.pricePaid, null);
      assert.equal(r.data.estimatedValue, null);
    }
    const own = await alice('GET', `/jerseys/${alicesShirt}`);
    assert.equal(own.data.estimatedValue, 200);
  });

  test('nobody else can edit or delete a jersey', async () => {
    assert.equal((await bob('PUT', `/jerseys/${alicesShirt}`, { club: 'Liverpool' })).status, 404);
    assert.equal((await bob('DELETE', `/jerseys/${alicesShirt}`)).status, 404);
    assert.equal((await anon('PUT', `/jerseys/${alicesShirt}`, { club: 'Liverpool' })).status, 401);
  });

  test('the owner can update the estimated value', async () => {
    const r = await alice('PUT', `/jerseys/${alicesShirt}`, { estimatedValue: 250 });
    assert.equal(r.data.estimatedValue, 250);
  });

  test('"My collection" needs a login and only lists your own shirts', async () => {
    assert.equal((await anon('GET', '/jerseys?scope=mine')).status, 401);
    const r = await bob('GET', '/jerseys?scope=mine');
    assert.deepEqual(r.data, []);
  });
});

describe('public collections', () => {
  test('a private collection has no public page', async () => {
    const c = await carol('POST', '/jerseys', shirt({ club: 'Sporting CP', season: '2002/03', pricePaid: 50 }));
    carolsShirt = c.data.id;
    assert.equal((await anon('GET', '/u/carol')).status, 404);
  });

  test('link names are checked', async () => {
    const bad = await carol('PUT', '/auth/me/public', { isPublic: true, handle: 'no spaces!', bio: '' });
    assert.equal(bad.status, 400);
    const ok = await carol('PUT', '/auth/me/public', { isPublic: true, handle: 'Carol', bio: 'Sporting fan' });
    assert.equal(ok.status, 200);
    assert.equal(ok.data.user.handle, 'carol');
    const taken = await bob('PUT', '/auth/me/public', { isPublic: true, handle: 'carol', bio: '' });
    assert.equal(taken.status, 409);
  });

  test('a public page shows the shirts without prices', async () => {
    const r = await anon('GET', '/u/carol');
    assert.equal(r.status, 200);
    assert.equal(r.data.jerseys.length, 1);
    assert.equal(r.data.jerseys[0].pricePaid, null);
    assert.equal(r.data.email, undefined);
    const members = await anon('GET', '/members');
    assert.deepEqual(
      members.data.map((m: { handle: string }) => m.handle),
      ['carol'],
    );
  });
});

describe('likes', () => {
  test('logged-out visitors cannot like', async () => {
    assert.equal((await anon('POST', `/jerseys/${carolsShirt}/like`)).status, 401);
  });

  test('you cannot like your own shirt', async () => {
    assert.equal((await carol('POST', `/jerseys/${carolsShirt}/like`)).status, 400);
  });

  test('liking is counted once per member', async () => {
    let r = await bob('POST', `/jerseys/${carolsShirt}/like`);
    assert.deepEqual(r.data, { likes: 1, likedByMe: true });
    r = await bob('POST', `/jerseys/${carolsShirt}/like`);
    assert.equal(r.data.likes, 1);
    r = await alice('POST', `/jerseys/${carolsShirt}/like`);
    assert.equal(r.data.likes, 2);
  });

  test('likes show on the shirt, the member and the most-liked list', async () => {
    const asBob = await bob('GET', `/jerseys/${carolsShirt}`);
    assert.equal(asBob.data.likes, 2);
    assert.equal(asBob.data.likedByMe, true);
    const asAnon = await anon('GET', '/u/carol');
    assert.equal(asAnon.data.jerseys[0].likedByMe, false);
    assert.equal(asAnon.data.likeCount, 2);
    const popular = await anon('GET', '/popular');
    assert.equal(popular.data[0].jersey.id, carolsShirt);
    assert.equal(popular.data[0].owner.handle, 'carol');
    assert.equal(popular.data[0].jersey.pricePaid, null);
  });

  test('unliking takes the like away', async () => {
    const r = await bob('DELETE', `/jerseys/${carolsShirt}/like`);
    assert.deepEqual(r.data, { likes: 1, likedByMe: false });
  });

  test('shirts in private collections cannot be liked', async () => {
    const b = await bob('POST', '/jerseys', shirt({ club: 'Real Madrid' }));
    assert.equal((await carol('POST', `/jerseys/${b.data.id}/like`)).status, 404);
  });

  test("the site owner's showcase shirts can be liked", async () => {
    const r = await bob('POST', `/jerseys/${alicesShirt}/like`);
    assert.equal(r.status, 200);
    assert.equal(r.data.likes, 1);
  });
});

describe('spreadsheet import', () => {
  test('imports new shirts and skips ones already in the collection', async () => {
    const r = await bob('POST', '/jerseys/import', {
      jerseys: [shirt({ club: 'Juventus', season: '2018/19', estimatedValue: 90 }), shirt({ club: 'Real Madrid' })],
    });
    assert.equal(r.status, 200);
    assert.equal(r.data.added, 1);
    assert.equal(r.data.skipped, 1);
    const mine = await bob('GET', '/jerseys?scope=mine');
    assert.equal(mine.data.find((j: { club: string }) => j.club === 'Juventus').estimatedValue, 90);
  });
});

describe('automatic backups', () => {
  test('only the site owner can see or run them', async () => {
    assert.equal((await bob('GET', '/auto-backups')).status, 403);
    assert.equal((await anon('POST', '/auto-backups')).status, 401);
  });

  test('a backup is a zip of the database and photos', async () => {
    // A 1×1 PNG as the jersey's photo.
    const png = Uint8Array.from(
      atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='),
      (c) => c.charCodeAt(0),
    );
    const form = new FormData();
    form.append('photos', new Blob([png], { type: 'image/png' }), 'shirt.png');
    const up = await alice('POST', `/jerseys/${alicesShirt}/photos`, form);
    assert.equal(up.status, 201);
    const photoFile = path.basename(up.data.photos[0].url);

    const r = await alice('POST', '/auto-backups');
    assert.equal(r.status, 200);
    assert.equal(r.data.backups.length, 1);
    const file = path.join(backupDir, r.data.backups[0].name);
    const { readFileSync } = await import('node:fs');
    const zip = unzipSync(readFileSync(file));
    assert.ok(zip['jerseys.db'].length > 0, 'database is in the zip');
    // A real SQLite file, not an empty or half-written one.
    assert.equal(new TextDecoder().decode(zip['jerseys.db'].slice(0, 15)), 'SQLite format 3');
    assert.deepEqual(zip[`uploads/${photoFile}`], png, 'photo is in the zip, unchanged');
  });

  test('only the newest backups are kept (BACKUP_KEEP)', async () => {
    await alice('POST', '/auto-backups');
    const r = await alice('POST', '/auto-backups');
    assert.equal(r.data.backups.length, 2);
    const zips = readdirSync(backupDir).filter((f) => f.endsWith('.zip'));
    assert.equal(zips.length, 2);
    assert.equal(readdirSync(backupDir).some((f) => f.endsWith('.partial') || f.endsWith('.db')), false);
  });
});
