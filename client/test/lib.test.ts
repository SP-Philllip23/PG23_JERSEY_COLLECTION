/** Checks of the app's own logic (no browser needed). Run with: npm test */
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { parseCsv, toCsv } from '../src/lib/csv';
import { findSameShirt } from '../src/lib/format';
import { fitWithin } from '../src/lib/image';
import { jerseysToRows, mapHeaders, rowsToJerseys, TEMPLATE } from '../src/lib/importRows';
import { collectionInsights } from '../src/lib/stats';
import type { Jersey, JerseyInput } from '../src/lib/types';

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
