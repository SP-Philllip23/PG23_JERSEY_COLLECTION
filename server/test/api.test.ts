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
const cookies = new WeakMap<object, () => string>();
const cookieOf = async (c: object) => cookies.get(c)!();

function client() {
  let cookie = '';
  const call = async (method: string, url: string, body?: unknown) => {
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
  cookies.set(call, () => cookie);
  return call;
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

describe('profile cover', () => {
  const uploads = path.join(dataDir, 'uploads');
  const png = (name = 'cover.png') => {
    const form = new FormData();
    form.append('cover', new Blob([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], { type: 'image/png' }), name);
    return form;
  };
  const fileOf = (url: string) => url.replace('/uploads/', '');

  test('needs a login and an image', async () => {
    assert.equal((await anon('POST', '/auth/me/cover', png())).status, 401);
    const form = new FormData();
    form.append('cover', new Blob(['hello'], { type: 'text/plain' }), 'cover.txt');
    assert.equal((await carol('POST', '/auth/me/cover', form)).status, 400);
  });

  test('a cover shows on the public page, and replacing it deletes the old file', async () => {
    const first = await carol('POST', '/auth/me/cover', png());
    assert.equal(first.status, 200);
    const firstUrl: string = first.data.user.coverUrl;
    assert.match(firstUrl, /^\/uploads\/cover-.+\.png$/);
    assert.equal((await anon('GET', '/u/carol')).data.coverUrl, firstUrl);
    const second = await carol('POST', '/auth/me/cover', png());
    assert.notEqual(second.data.user.coverUrl, firstUrl);
    assert.ok(!readdirSync(uploads).includes(fileOf(firstUrl)));
    assert.ok(readdirSync(uploads).includes(fileOf(second.data.user.coverUrl)));
  });

  test('comes back from a personal backup', async () => {
    const res = await fetch(`${base}/backup`, { headers: { Cookie: await cookieOf(carol) } });
    const zip = unzipSync(new Uint8Array(await res.arrayBuffer()));
    assert.ok(zip['cover.png']);
    const form = new FormData();
    form.append('backup', new Blob([new Uint8Array(await (await fetch(`${base}/backup`, { headers: { Cookie: await cookieOf(carol) } })).arrayBuffer())], { type: 'application/zip' }), 'backup.zip');
    assert.equal((await bob('GET', '/auth/me')).data.user.coverUrl, null);
    assert.equal((await bob('POST', '/restore', form)).status, 200);
    assert.match((await bob('GET', '/auth/me')).data.user.coverUrl, /^\/uploads\//);
  });

  test('removing it deletes the file', async () => {
    const before = (await carol('GET', '/auth/me')).data.user.coverUrl as string;
    const r = await carol('DELETE', '/auth/me/cover');
    assert.equal(r.data.user.coverUrl, null);
    assert.ok(!readdirSync(uploads).includes(fileOf(before)));
    await bob('DELETE', '/auth/me/cover');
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

describe('home page shirts', () => {
  test('nothing is chosen at first', async () => {
    assert.deepEqual((await anon('GET', '/home-shirts')).data, { ids: [] });
  });

  test('the site owner picks up to 5 showcase shirts, in order', async () => {
    const a = await alice('POST', '/jerseys', shirt({ club: 'Arsenal' }));
    const b = await alice('POST', '/jerseys', shirt({ club: 'Benfica' }));
    const r = await alice('PUT', '/home-shirts', { ids: [b.data.id, alicesShirt, a.data.id] });
    assert.equal(r.status, 200);
    assert.deepEqual((await anon('GET', '/home-shirts')).data.ids, [b.data.id, alicesShirt, a.data.id]);

    // A deleted shirt drops out by itself.
    await alice('DELETE', `/jerseys/${b.data.id}`);
    assert.deepEqual((await anon('GET', '/home-shirts')).data.ids, [alicesShirt, a.data.id]);
    await alice('DELETE', `/jerseys/${a.data.id}`);
  });

  test("members can't choose, and other people's shirts can't be chosen", async () => {
    assert.equal((await bob('PUT', '/home-shirts', { ids: [] })).status, 403);
    assert.equal((await anon('PUT', '/home-shirts', { ids: [] })).status, 401);
    assert.equal((await alice('PUT', '/home-shirts', { ids: [carolsShirt] })).status, 400);
    assert.equal((await alice('PUT', '/home-shirts', { ids: [1, 2, 3, 4, 5, 6] })).status, 400);
  });

  test('an empty list goes back to choosing automatically', async () => {
    assert.equal((await alice('PUT', '/home-shirts', { ids: [] })).status, 200);
    assert.deepEqual((await anon('GET', '/home-shirts')).data.ids, []);
  });
});

describe('collection goals', () => {
  const goal = { title: '', club: 'Manchester United', kitType: 'Home', fromYear: 2000, toYear: 2024, seasonStyle: 'club' };
  let id = 0;

  test('need a login', async () => {
    assert.equal((await anon('GET', '/goals')).status, 401);
  });

  test('an unnamed goal gets a name from what it covers', async () => {
    const r = await alice('POST', '/goals', goal);
    assert.equal(r.status, 201);
    assert.equal(r.data.title, 'Manchester United home shirts');
    assert.equal(r.data.kitType, 'Home');
    id = r.data.id;
  });

  test('the season range is checked', async () => {
    assert.equal((await alice('POST', '/goals', { ...goal, fromYear: 2024, toYear: 2000 })).status, 400);
    assert.equal((await alice('POST', '/goals', { ...goal, fromYear: 1900, toYear: 2024 })).status, 400);
    assert.equal((await alice('POST', '/goals', { ...goal, seasonStyle: 'decade' })).status, 400);
  });

  test('goals are private to each member', async () => {
    assert.deepEqual((await bob('GET', '/goals')).data, []);
    assert.equal((await bob('PUT', `/goals/${id}`, goal)).status, 404);
    assert.equal((await bob('DELETE', `/goals/${id}`)).status, 404);
  });

  test('a goal can be changed, with "any kit"', async () => {
    const r = await alice('PUT', `/goals/${id}`, { ...goal, title: 'Every United shirt', kitType: '' });
    assert.equal(r.data.title, 'Every United shirt');
    assert.equal(r.data.kitType, null);
  });
});

describe('matchday memories', () => {
  const memory = {
    matchDate: '2008-05-21',
    opponent: 'Chelsea',
    competition: 'Champions League final',
    venue: 'Luzhniki, Moscow',
    scoreFor: 1,
    scoreAgainst: 1,
    attended: false,
    note: 'Won on penalties',
  };
  let id = 0;

  test('the owner can add one to their shirt', async () => {
    const r = await alice('POST', `/jerseys/${alicesShirt}/memories`, memory);
    assert.equal(r.status, 201);
    assert.equal(r.data.opponent, 'Chelsea');
    assert.equal(r.data.attended, false);
    id = r.data.id;
  });

  test('nobody else can add, change or remove them', async () => {
    assert.equal((await bob('POST', `/jerseys/${alicesShirt}/memories`, memory)).status, 404);
    assert.equal((await bob('PUT', `/jerseys/${alicesShirt}/memories/${id}`, memory)).status, 404);
    assert.equal((await bob('DELETE', `/jerseys/${alicesShirt}/memories/${id}`)).status, 404);
    assert.equal((await anon('POST', `/jerseys/${alicesShirt}/memories`, memory)).status, 401);
  });

  test('dates and scores are checked', async () => {
    const add = (m: object) => alice('POST', `/jerseys/${alicesShirt}/memories`, { ...memory, ...m });
    assert.equal((await add({ matchDate: '21/05/2008' })).status, 400);
    assert.equal((await add({ opponent: ' ' })).status, 400);
    assert.equal((await add({ scoreAgainst: null })).status, 400, 'half a score');
    assert.equal((await add({ scoreFor: -1 })).status, 400);
  });

  test('anyone who can see the shirt can read them, oldest match first', async () => {
    await alice('POST', `/jerseys/${alicesShirt}/memories`, { ...memory, matchDate: '2007-08-12', opponent: 'Reading', scoreFor: 0, scoreAgainst: 0, note: null });
    const r = await anon('GET', `/jerseys/${alicesShirt}/memories`);
    assert.deepEqual(
      r.data.map((m: { opponent: string }) => m.opponent),
      ['Reading', 'Chelsea'],
    );
  });

  test('the owner can edit and remove them', async () => {
    const r = await alice('PUT', `/jerseys/${alicesShirt}/memories/${id}`, { ...memory, attended: true });
    assert.equal(r.data.attended, true);
    const list = await alice('GET', `/jerseys/${alicesShirt}/memories`);
    const reading = list.data.find((m: { opponent: string }) => m.opponent === 'Reading');
    assert.equal((await alice('DELETE', `/jerseys/${alicesShirt}/memories/${reading.id}`)).status, 204);
    assert.equal((await alice('GET', `/jerseys/${alicesShirt}/memories`)).data.length, 1);
  });

  test('they are deleted with the shirt', async () => {
    const j = await alice('POST', '/jerseys', shirt({ club: 'Sporting CP', season: '2002/03' }));
    await alice('POST', `/jerseys/${j.data.id}/memories`, memory);
    await alice('DELETE', `/jerseys/${j.data.id}`);
    assert.equal((await anon('GET', `/jerseys/${j.data.id}/memories`)).status, 404);
  });
});

describe('personal backup', () => {
  test('carries goals and matchday memories to another account', async () => {
    const res = await fetch(`${base}/backup`, { headers: { Cookie: await cookieOf(alice) } });
    assert.equal(res.status, 200);
    const zip = new Uint8Array(await res.arrayBuffer());
    const form = new FormData();
    form.append('backup', new Blob([zip], { type: 'application/zip' }), 'backup.zip');
    const r = await carol('POST', '/restore', form);
    assert.equal(r.status, 200);
    assert.equal(r.data.goalsAdded, 1);
    assert.equal(r.data.memoriesAdded, 1);
    const goals = await carol('GET', '/goals');
    assert.equal(goals.data[0].title, 'Every United shirt');
    // Restoring the same backup again adds nothing twice.
    const again = await carol('POST', '/restore', form);
    assert.equal(again.data.goalsAdded, 0);
    assert.equal(again.data.memoriesAdded, 0);
  });
});
