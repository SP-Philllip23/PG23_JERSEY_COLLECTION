/** Checks of the app's own logic (no browser needed). Run with: npm test */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { parseCsv, toCsv } from '../src/lib/csv';
import { findSameShirt } from '../src/lib/format';
import { goalProgress, seasonLabel } from '../src/lib/goals';
import { fitWithin, isHeicFile, isHeicHeader } from '../src/lib/image';
import { pickKitColors, TOP_LEAGUES } from '../src/lib/kitColors';
import { matchResult, memorySummary } from '../src/lib/memories';
import { groupPlayers, playerKey, playerPath, usualNumber } from '../src/lib/players';
import { jerseysToRows, mapHeaders, rowsToJerseys, TEMPLATE } from '../src/lib/importRows';
import { collectionInsights } from '../src/lib/stats';
import type { GoalInput, Jersey, JerseyInput, Memory, Wish } from '../src/lib/types';

const input = (extra: Partial<JerseyInput> = {}): JerseyInput => ({
  club: 'Manchester United',
  season: '2007/08',
  kitType: 'Home',
  playerName: 'Ronaldo',
  playerNumber: '7',
  league: null,
  competition: null,
  brand: 'Nike',
  sponsor: 'AIG',
  size: 'L',
  condition: 'Mint',
  version: 'Authentic',
  signed: true,
  favorite: false,
  primaryColor: '#da291c',
  secondaryColor: '#ffffff',
  acquiredOn: '2021-06-01',
  pricePaid: 180,
  estimatedValue: 300,
  notes: 'Moscow, "the" final, 2008',
  ...extra,
});

let nextId = 1;
const jersey = (extra: Partial<JerseyInput> = {}): Jersey => ({
  ...input(extra),
  id: nextId++,
  userId: 1,
  isSample: false,
  createdAt: '2026-01-01 00:00:00',
  updatedAt: '2026-01-01 00:00:00',
  photos: [],
  likes: 0,
  likedByMe: false,
});

describe('CSV', () => {
  test('reads quotes, commas and line breaks inside cells', () => {
    assert.deepEqual(parseCsv('a,b\n"x, y","say ""hi""\nthere"\n'), [
      ['a', 'b'],
      ['x, y', 'say "hi"\nthere'],
    ]);
  });

  test('writing then reading gives back the same cells', () => {
    const rows = [['Club', 'Notes'], ['Real Madrid', 'Bought in "Madrid", 2014\nSigned']];
    assert.deepEqual(parseCsv(toCsv(rows)), rows);
  });
});

describe('spreadsheet import', () => {
  test('recognises common column names', () => {
    assert.deepEqual(mapHeaders(['Team', 'Year', 'Worth', 'Cost', 'Whatever']), [
      'club',
      'season',
      'estimatedValue',
      'pricePaid',
      null,
    ]);
  });

  test('tidies values and reports problems', () => {
    const fields = mapHeaders(['Club', 'Season', 'Kit', 'Value', 'Size']);
    const [good, bad] = rowsToJerseys(
      [
        ['Arsenal', '2003/04', 'away', '£1,250.50', 'kids'],
        ['', '1999', 'home', 'lots', ''],
      ],
      fields,
    );
    assert.equal(good.input.kitType, 'Away');
    assert.equal(good.input.estimatedValue, 1250.5);
    assert.deepEqual(good.problems, []);
    assert.ok(bad.problems.some((p) => p.includes('Club')));
    assert.ok(bad.problems.some((p) => p.includes('estimated value')));
  });

  test('the template matches the columns the import understands', () => {
    assert.equal(mapHeaders(TEMPLATE[0]).includes(null), false);
  });
});

describe('export', () => {
  test('an exported collection imports back exactly as it was', () => {
    const shirts = [input(), input({ club: 'Sporting CP', signed: false, estimatedValue: null, notes: null })];
    const csv = toCsv(jerseysToRows(shirts));
    const [header, ...rows] = parseCsv(csv);
    const back = rowsToJerseys(rows, mapHeaders(header));
    assert.deepEqual(
      back.map((r) => r.problems),
      [[], []],
    );
    assert.deepEqual(
      back.map((r) => r.input),
      shirts,
    );
  });
});

describe('duplicate check', () => {
  test('finds the same shirt regardless of case and spacing', () => {
    const list = [jersey({ club: 'Manchester United', season: '2007/08' })];
    assert.equal(findSameShirt(input({ club: ' manchester united ' }), list).length, 1);
    assert.equal(findSameShirt(input({ kitType: 'Away' }), list).length, 0);
    assert.equal(findSameShirt(input(), list, list[0].id).length, 0, 'ignores the shirt being edited');
  });
});

describe('stats', () => {
  test('adds up value and gain only where both numbers are known', () => {
    const s = collectionInsights([
      jersey({ pricePaid: 100, estimatedValue: 150 }),
      jersey({ pricePaid: 80, estimatedValue: 60 }),
      jersey({ pricePaid: null, estimatedValue: 500 }),
      jersey({ pricePaid: 40, estimatedValue: null }),
    ]);
    assert.equal(s.value, 710);
    assert.equal(s.valuedCount, 3);
    assert.equal(s.gain, 30); // (150 - 100) + (60 - 80)
    assert.equal(s.gainCount, 2);
    assert.equal(s.gainPaid, 180);
    assert.equal(s.spent, 220);
    assert.equal(s.mostValuable?.estimatedValue, 500);
  });

  test('counts shirts by player, league, maker and sponsor', () => {
    const s = collectionInsights([
      jersey({ playerName: 'Ronaldo', league: 'Premier League', brand: 'Nike', sponsor: 'AIG' }),
      jersey({ playerName: 'ronaldo ', league: 'premier  league', brand: 'Adidas', sponsor: null }),
      jersey({ playerName: null, league: null, brand: 'adidas', sponsor: null }),
      jersey({ playerName: 'Messi', league: 'La Liga', brand: 'Nike', sponsor: '' }),
      jersey({ playerName: null, league: null, brand: 'Nike', sponsor: 'Spotify' }),
    ]);
    assert.deepEqual(s.players, [{ label: 'Ronaldo', value: 2 }, { label: 'Messi', value: 1 }]);
    assert.deepEqual(s.leagues, [{ label: 'Premier League', value: 2 }, { label: 'La Liga', value: 1 }]);
    assert.deepEqual(s.makers, [{ label: 'Nike', value: 3 }, { label: 'Adidas', value: 2 }]);
    assert.deepEqual(s.sponsors, [{ label: 'AIG', value: 1 }, { label: 'Spotify', value: 1 }]);
    assert.deepEqual(s.filled, { players: 3, leagues: 3, makers: 5, sponsors: 2 });
  });

  test('folds everything past the top 8 into "Other"', () => {
    const s = collectionInsights(
      Array.from({ length: 10 }, (_, i) => jersey({ brand: `Maker ${i}` })),
    );
    assert.equal(s.makers.length, 8);
    assert.deepEqual(s.makers.at(-1), { label: 'Other', value: 3 });
  });
});

describe('photo shrinking', () => {
  test('scales the long side down to the limit, keeping the shape', () => {
    assert.deepEqual(fitWithin(4000, 3000), { width: 2000, height: 1500 });
    assert.deepEqual(fitWithin(3024, 4032), { width: 1500, height: 2000 });
  });

  test('never enlarges small photos', () => {
    assert.deepEqual(fitWithin(800, 600), { width: 800, height: 600 });
  });
});

/** Builds the start of an ISO media file: an "ftyp" box with a main brand and extra brands. */
function ftyp(major: string, ...compatible: string[]) {
  const brands = [major, '\0\0\0\0', ...compatible].join('');
  const size = 8 + brands.length;
  const bytes = new Uint8Array(Math.max(size, 32));
  bytes.set([0, 0, 0, size]);
  bytes.set([...'ftyp' + brands].map((c) => c.charCodeAt(0)), 4);
  return bytes;
}

describe('iPhone HEIC photos', () => {
  test('recognises HEIC and HEIF files from their first bytes', () => {
    assert.equal(isHeicHeader(ftyp('heic', 'mif1', 'heic')), true);
    assert.equal(isHeicHeader(ftyp('mif1', 'heic')), true);
    assert.equal(isHeicHeader(ftyp('heix')), true);
  });

  test('leaves AVIF, JPEG and MP4 files alone', () => {
    assert.equal(isHeicHeader(ftyp('avif', 'mif1', 'miaf')), false);
    assert.equal(isHeicHeader(ftyp('mif1', 'avif')), false);
    assert.equal(isHeicHeader(ftyp('isom', 'mp41')), false);
    assert.equal(isHeicHeader(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new Array(28).fill(0)])), false);
    assert.equal(isHeicHeader(new Uint8Array(4)), false);
  });

  test('spots a HEIC photo even when the file has no type', async () => {
    assert.equal(await isHeicFile(new Blob([ftyp('heic', 'mif1')])), true);
    assert.equal(await isHeicFile(new Blob([], { type: 'image/heic' })), true);
    assert.equal(await isHeicFile(new Blob([ftyp('avif', 'mif1')])), false);
  });
});

/** A test "photo": background colour, a shirt-coloured block in the middle, and a stripe. */
function photo(bg: number[], shirt: number[], stripe: number[] | null, w = 60, h = 80) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const inShirt = x >= w * 0.15 && x < w * 0.85 && y >= h * 0.1 && y < h * 0.9;
      const inStripe = stripe && inShirt && x >= w * 0.45 && x < w * 0.55;
      // a little noise and shade, like a real photo
      const shade = ((x * 7 + y * 13) % 11) - 5;
      const c = inStripe ? stripe : inShirt ? shirt : bg;
      data.set([c[0] + shade, c[1] + shade, c[2] + shade, 255], (y * w + x) * 4);
    }
  }
  return { data, w, h };
}

describe('shirt colours from a photo', () => {
  test('finds the shirt and its stripe, not the background', () => {
    const p = photo([235, 235, 232], [200, 20, 40], [250, 250, 250]);
    assert.deepEqual(pickKitColors(p.data, p.w, p.h), { primary: '#c81428', secondary: '#ffffff' });
  });

  test('keeps a white logo on a shirt photographed on white', () => {
    const p = photo([255, 255, 255], [3, 70, 140], [220, 228, 234]);
    assert.deepEqual(pickKitColors(p.data, p.w, p.h), { primary: '#03468c', secondary: '#ffffff' });
  });

  test('works when the background is a colour too', () => {
    const p = photo([30, 140, 60], [20, 40, 110], [240, 210, 0]);
    assert.deepEqual(pickKitColors(p.data, p.w, p.h), { primary: '#14286e', secondary: '#f0d201' });
  });

  test('a close-up that fills the photo still gives its colour', () => {
    const p = photo([108, 171, 221], [108, 171, 221], null);
    assert.deepEqual(pickKitColors(p.data, p.w, p.h), { primary: '#6cabdd', secondary: '#1f3b73' });
  });

  test('offers the six top leagues', () => {
    assert.deepEqual(
      TOP_LEAGUES.map((l) => l.name),
      ['Premier League', 'La Liga', 'Serie A', 'Bundesliga', 'Ligue 1', 'Liga Portugal'],
    );
  });
});

describe('players', () => {
  test('groups shirts by player, ignoring case and spaces, in season order', () => {
    const shirts = [
      jersey({ club: 'Real Madrid', season: '2013/14', playerName: 'Ronaldo', playerNumber: '7', signed: false }),
      jersey({ club: 'Sporting CP', season: '2002/03', playerName: 'ronaldo ', playerNumber: '28', signed: false }),
      jersey({ club: 'Manchester United', season: '2007/08', playerName: 'Ronaldo', playerNumber: '7' }),
      jersey({ club: 'Portugal', season: '2016', playerName: 'Ronaldo', playerNumber: '7', signed: false }),
      jersey({ club: 'Barcelona', season: '2010/11', playerName: 'Messi', playerNumber: '10' }),
      jersey({ club: 'Arsenal', season: '2003/04', playerName: null, playerNumber: null }),
    ];
    const [ronaldo, messi, ...rest] = groupPlayers(shirts);
    assert.equal(rest.length, 0, 'shirts without a name are left out');
    assert.equal(ronaldo.name, 'Ronaldo', 'the most common spelling is used');
    assert.deepEqual(ronaldo.clubs, ['Sporting CP', 'Manchester United', 'Real Madrid', 'Portugal']);
    assert.deepEqual(ronaldo.path, ['Sporting CP', 'Manchester United', 'Real Madrid', 'Portugal']);
    assert.deepEqual(ronaldo.numbers, ['28', '7']);
    assert.equal(ronaldo.firstYear, 2002);
    assert.equal(ronaldo.lastYear, 2016);
    assert.equal(ronaldo.signed, 1);
    assert.equal(messi.jerseys.length, 1);
  });

  test('the career path counts a return to a club', () => {
    const [p] = groupPlayers([
      jersey({ club: 'Manchester United', season: '2021/22', playerName: 'Ronaldo' }),
      jersey({ club: 'Real Madrid', season: '2013/14', playerName: 'Ronaldo' }),
      jersey({ club: 'Manchester United', season: '2007/08', playerName: 'Ronaldo' }),
      jersey({ club: 'Manchester United', season: '2008/09', playerName: 'Ronaldo' }),
    ]);
    assert.deepEqual(p.path, ['Manchester United', 'Real Madrid', 'Manchester United']);
    assert.deepEqual(p.clubs, ['Manchester United', 'Real Madrid']);
  });

  test('fills in the number a player usually wears, at this club if possible', () => {
    const shirts = [
      jersey({ club: 'Sporting CP', season: '2002/03', playerName: 'Ronaldo', playerNumber: '28' }),
      jersey({ club: 'Manchester United', season: '2003/04', playerName: 'Ronaldo', playerNumber: '7' }),
      jersey({ club: 'Real Madrid', season: '2009/10', playerName: 'Ronaldo', playerNumber: '9' }),
      jersey({ club: 'Real Madrid', season: '2013/14', playerName: 'Ronaldo', playerNumber: '7' }),
      jersey({ club: 'Juventus', season: '2018/19', playerName: 'RONALDO', playerNumber: '7' }),
      jersey({ club: 'Barcelona', season: '2010/11', playerName: 'Messi', playerNumber: null }),
    ];
    assert.deepEqual(usualNumber(shirts, 'Ronaldo', 'Sporting CP'), { number: '28', atClub: true });
    assert.deepEqual(usualNumber(shirts, 'ronaldo', 'manchester united'), { number: '7', atClub: true });
    // one 9 and one 7 at Real Madrid: the newer shirt wins
    assert.deepEqual(usualNumber(shirts, 'Ronaldo', 'Real Madrid'), { number: '7', atClub: true });
    // a new club: their most common number anywhere
    assert.deepEqual(usualNumber(shirts, 'Ronaldo', 'Al Nassr'), { number: '7', atClub: false });
    assert.equal(usualNumber(shirts, 'Messi', 'Barcelona'), null, 'no numbered shirts');
    assert.equal(usualNumber(shirts, 'Someone new', 'Barcelona'), null);
  });

  test('names make safe links and match however they are typed', () => {
    assert.equal(playerPath(' Son Heung-min '), '/players/Son%20Heung-min');
    assert.equal(playerKey('  Cristiano   RONALDO '), 'cristiano ronaldo');
  });
});

describe('collection goals', () => {
  const goal: GoalInput = {
    title: 'United home',
    club: 'Manchester United',
    kitType: 'Home',
    fromYear: 2006,
    toYear: 2009,
    seasonStyle: 'club',
  };
  const wish = (season: string): Wish => ({
    id: 1,
    club: 'Manchester United',
    season,
    kitType: 'Home',
    playerName: null,
    playerNumber: null,
    version: 'Replica',
    size: null,
    priority: 'Want',
    budget: null,
    link: null,
    notes: null,
    primaryColor: '#da291c',
    secondaryColor: '#ffffff',
    createdAt: '',
    updatedAt: '',
  });

  test('writes seasons the way the goal asks', () => {
    assert.equal(seasonLabel(2007, 'club'), '2007/08');
    assert.equal(seasonLabel(1999, 'club'), '1999/00');
    assert.equal(seasonLabel(2016, 'year'), '2016');
  });

  test('counts matching shirts, ignoring other clubs and kits', () => {
    const p = goalProgress(
      goal,
      [
        jersey({ club: 'manchester united', season: '2007/08', kitType: 'Home' }),
        jersey({ club: 'Manchester United', season: '2007-08', kitType: 'Home' }), // a second copy
        jersey({ club: 'Manchester United', season: '2008/09', kitType: 'Away' }), // wrong kit
        jersey({ club: 'Real Madrid', season: '2006/07', kitType: 'Home' }), // wrong club
      ],
      [wish('2009/10')],
    );
    assert.deepEqual(
      p.slots.map((s) => s.label),
      ['2006/07', '2007/08', '2008/09', '2009/10'],
    );
    assert.equal(p.have, 1);
    assert.equal(p.total, 4);
    assert.equal(p.percent, 25);
    assert.equal(p.slots[1].owned.length, 2);
    assert.equal(p.slots[3].wish?.season, '2009/10');
    assert.deepEqual(
      p.missing.map((s) => s.year),
      [2006, 2008, 2009],
    );
  });

  test('"any kit" counts every kit', () => {
    const p = goalProgress({ ...goal, kitType: null }, [jersey({ season: '2008/09', kitType: 'Away' })]);
    assert.equal(p.have, 1);
  });
});

describe('matchday memories', () => {
  const m = (scoreFor: number | null, scoreAgainst: number | null, attended = true): Memory => ({
    id: 1,
    jerseyId: 1,
    matchDate: '2008-05-21',
    opponent: 'Chelsea',
    competition: null,
    venue: null,
    scoreFor,
    scoreAgainst,
    attended,
    note: null,
    createdAt: '',
  });

  test('reads the result from the shirt’s side', () => {
    assert.equal(matchResult(m(3, 1))?.code, 'W');
    assert.equal(matchResult(m(1, 1))?.code, 'D');
    assert.equal(matchResult(m(0, 2))?.code, 'L');
    assert.equal(matchResult(m(null, null)), null);
  });

  test('sums up a shirt’s matches', () => {
    assert.equal(
      memorySummary([m(3, 1), m(2, 0, false), m(1, 1), m(null, null)]),
      '4 matches · 3 at the ground · won 2, drew 1',
    );
    assert.equal(memorySummary([m(null, null, false)]), '1 match');
  });
});
