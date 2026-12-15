import { CONDITIONS, KIT_TYPES, SIZES, VERSIONS, type JerseyInput } from './types';

/** Column headings we recognise, in lower case without spaces or punctuation. */
const ALIASES: Record<keyof JerseyInput, string[]> = {
  club: ['club', 'team', 'clubteam', 'clubname', 'teamname'],
  season: ['season', 'year', 'seasonyear'],
  kitType: ['kit', 'kittype', 'type', 'shirttype'],
  playerName: ['player', 'playername', 'name', 'printedname'],
  playerNumber: ['number', 'no', 'num', 'playernumber', 'shirtnumber', 'squadnumber'],
  league: ['league'],
  competition: ['competition', 'cup', 'tournament'],
  brand: ['brand', 'manufacturer', 'maker', 'kitmaker', 'kitmanufacturer'],
  sponsor: ['sponsor', 'shirtsponsor'],
  size: ['size'],
  condition: ['condition', 'state'],
  version: ['version', 'edition', 'replicaauthentic'],
  signed: ['signed', 'autograph', 'autographed', 'signature'],
  favorite: ['favorite', 'favourite', 'fav', 'star', 'starred'],
  primaryColor: [
    'colour',
    'color',
    'primarycolour',
    'primarycolor',
    'maincolour',
    'maincolor',
    'colour1',
    'color1',
  ],
  secondaryColor: [
    'secondarycolour',
    'secondarycolor',
    'trimcolour',
    'trimcolor',
    'colour2',
    'color2',
    'secondcolour',
    'secondcolor',
  ],
  acquiredOn: [
    'acquired',
    'acquiredon',
    'date',
    'dateacquired',
    'bought',
    'purchased',
    'datebought',
    'purchasedate',
  ],
  pricePaid: ['price', 'pricepaid', 'cost', 'paid', 'amount'],
  estimatedValue: ['value', 'estimatedvalue', 'worth', 'marketvalue', 'currentvalue', 'valuation'],
  notes: ['notes', 'note', 'comments', 'comment', 'story', 'description'],
};

const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Which field each column feeds, or null for columns we don't use. */
export function mapHeaders(headers: string[]): (keyof JerseyInput | null)[] {
  const used = new Set<keyof JerseyInput>();
  return headers.map((h) => {
    const k = key(h);
    const field = (Object.keys(ALIASES) as (keyof JerseyInput)[]).find(
      (f) => !used.has(f) && ALIASES[f].includes(k),
    );
    if (field) used.add(field);
    return field ?? null;
  });
}

export const FIELD_LABEL: Record<keyof JerseyInput, string> = {
  club: 'Club',
  season: 'Season',
  kitType: 'Kit',
  playerName: 'Player',
  playerNumber: 'Number',
  league: 'League',
  competition: 'Competition',
  brand: 'Manufacturer',
  sponsor: 'Sponsor',
  size: 'Size',
  condition: 'Condition',
  version: 'Version',
  signed: 'Signed',
  favorite: 'Favourite',
  primaryColor: 'Main colour',
  secondaryColor: 'Trim colour',
  acquiredOn: 'Date acquired',
  pricePaid: 'Price paid',
  estimatedValue: 'Estimated value',
  notes: 'Notes',
};

/** "home" -> "Home", "match-worn" -> "Match worn"; unknown values are kept as typed. */
function pickFrom(list: string[], value: string, fallback: string) {
  if (!value) return fallback;
  return list.find((o) => key(o) === key(value)) ?? value;
}

const yes = (v: string) =>
  ['yes', 'y', 'true', '1', 'x', '✓', '✔'].includes(v.trim().toLowerCase());

const NAMED_COLOURS: Record<string, string> = {
  red: '#da291c',
  white: '#ffffff',
  black: '#111111',
  blue: '#1f4bd8',
  navy: '#1a237e',
  skyblue: '#6cabdd',
  green: '#00a650',
  yellow: '#f5c451',
  gold: '#d4a017',
  orange: '#f57c00',
  purple: '#6d28d9',
  claret: '#7a263a',
  maroon: '#7a0f14',
  grey: '#8a8f98',
  gray: '#8a8f98',
  pink: '#f48fb1',
  silver: '#c0c4cc',
};

function colour(v: string, fallback: string) {
  const s = v.trim();
  if (/^#?[0-9a-f]{6}$/i.test(s)) return (s.startsWith('#') ? s : `#${s}`).toLowerCase();
  return NAMED_COLOURS[key(s)] ?? fallback;
}

/** Reads 2020-03-14, 14/03/2020 (day first) or 14.03.2020; returns YYYY-MM-DD or null. */
function date(v: string): string | null {
  const s = v.trim();
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  m = s.match(/^(\d{4})$/);
  if (m) return `${m[1]}-01-01`;
  return null;
}

/** "£85.50", "85,50 €", "1,200" -> number, or null. */
function money(v: string): number | null {
  let s = v.replace(/[^\d.,-]/g, '');
  if (!s) return null;
  if (/,\d{1,2}$/.test(s) && !s.includes('.')) s = s.replace(',', '.'); // 85,50
  s = s.replace(/,/g, '');
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export type ParsedRow = { line: number; input: JerseyInput; problems: string[] };

/** Builds jerseys from spreadsheet rows (after the heading row) using the column mapping. */
export function rowsToJerseys(rows: string[][], fields: (keyof JerseyInput | null)[]): ParsedRow[] {
  return rows.map((cells, i) => {
    const get = (f: keyof JerseyInput) => {
      const col = fields.indexOf(f);
      return col >= 0 ? (cells[col] ?? '').trim() : '';
    };
    const problems: string[] = [];
    const acquiredRaw = get('acquiredOn');
    const priceRaw = get('pricePaid');
    const valueRaw = get('estimatedValue');
    const input: JerseyInput = {
      club: get('club'),
      season: get('season'),
      kitType: pickFrom(KIT_TYPES, get('kitType'), 'Home'),
      playerName: get('playerName') || null,
      playerNumber: get('playerNumber').replace(/^#/, '') || null,
      league: get('league') || null,
      competition: get('competition') || null,
      brand: get('brand') || null,
      sponsor: get('sponsor') || null,
      size: pickFrom(SIZES, get('size'), '') || null,
      condition: pickFrom(CONDITIONS, get('condition'), 'Excellent'),
      version: pickFrom(VERSIONS, get('version'), 'Replica'),
      signed: yes(get('signed')),
      favorite: yes(get('favorite')),
      primaryColor: colour(get('primaryColor'), '#1f3b73'),
      secondaryColor: colour(get('secondaryColor'), '#ffffff'),
      acquiredOn: date(acquiredRaw),
      pricePaid: money(priceRaw),
      estimatedValue: money(valueRaw),
      notes: get('notes') || null,
    };
    if (!input.club) problems.push('Club is missing');
    if (!input.season) problems.push('Season is missing');
    if (input.playerNumber && input.playerNumber.length > 4)
      problems.push('Number is longer than 4 characters');
    if (acquiredRaw && !input.acquiredOn) problems.push(`Couldn’t read the date “${acquiredRaw}”`);
    if (priceRaw && input.pricePaid == null) problems.push(`Couldn’t read the price “${priceRaw}”`);
    if (valueRaw && input.estimatedValue == null)
      problems.push(`Couldn’t read the estimated value “${valueRaw}”`);
    return { line: i + 2, input, problems };
  });
}

export const TEMPLATE: string[][] = [
  [
    'Club',
    'Season',
    'Kit',
    'Player',
    'Number',
    'Version',
    'Size',
    'Condition',
    'Signed',
    'Favourite',
    'Colour',
    'Trim colour',
    'Date acquired',
    'Price paid',
    'Estimated value',
    'Manufacturer',
    'Sponsor',
    'League',
    'Competition',
    'Notes',
  ],
  [
    'Manchester United',
    '2007/08',
    'Home',
    'Ronaldo',
    '7',
    'Replica',
    'L',
    'Excellent',
    'yes',
    'yes',
    'red',
    'white',
    '2021-06-01',
    '120',
    '250',
    'Nike',
    'AIG',
    'Premier League',
    'Champions League',
    'Moscow final season',
  ],
];

/** Which field each TEMPLATE column holds, so exports can be imported again unchanged. */
const EXPORT_FIELDS = mapHeaders(TEMPLATE[0]) as (keyof JerseyInput)[];

/** A collection as spreadsheet rows (heading row first), in the same layout as TEMPLATE. */
export function jerseysToRows(jerseys: JerseyInput[]): string[][] {
  const cell = (v: JerseyInput[keyof JerseyInput]) =>
    typeof v === 'boolean' ? (v ? 'yes' : 'no') : v == null ? '' : String(v);
  return [TEMPLATE[0], ...jerseys.map((j) => EXPORT_FIELDS.map((f) => cell(j[f])))];
}
