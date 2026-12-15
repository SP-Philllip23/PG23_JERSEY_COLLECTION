/* Leagues, makers, sponsors and kit colours for the jersey form, and reading a shirt's colours from a photo. */

/** The six strongest leagues right now (UEFA country ranking), offered first in the league box. */
export const TOP_LEAGUES: { name: string; country: string }[] = [
  { name: 'Premier League', country: 'England' },
  { name: 'La Liga', country: 'Spain' },
  { name: 'Serie A', country: 'Italy' },
  { name: 'Bundesliga', country: 'Germany' },
  { name: 'Ligue 1', country: 'France' },
  { name: 'Liga Portugal', country: 'Portugal' },
];

/** Kit makers, offered in the manufacturer box (anything else can be typed). */
export const KIT_MAKERS: string[] = [
  'Adidas',
  'Castore',
  'Hummel',
  'Joma',
  'Kappa',
  'Le Coq Sportif',
  'Macron',
  'Mizuno',
  'New Balance',
  'Nike',
  'Puma',
  'Umbro',
];

/** Well-known shirt sponsors, offered in the sponsor box (anything else can be typed). */
export const FAMOUS_SPONSORS: string[] = [
  'AIG',
  'Chevrolet',
  'Etihad Airways',
  'Fly Emirates',
  'Jeep',
  'Qatar Airways',
  'Rakuten',
  'Revolut',
  'Samsung',
  'Snapdragon',
  'Spotify',
  'Standard Chartered',
  'Telekom',
];

/** Colours football shirts commonly come in, offered in the colour dropdowns. */
export const KIT_COLORS: { name: string; hex: string }[] = [
  { name: 'White', hex: '#ffffff' },
  { name: 'Cream', hex: '#f1e9d2' },
  { name: 'Grey', hex: '#8c9096' },
  { name: 'Black', hex: '#111111' },
  { name: 'Red', hex: '#d71f2b' },
  { name: 'Claret', hex: '#7a1f3d' },
  { name: 'Orange', hex: '#f26a21' },
  { name: 'Yellow', hex: '#ffd200' },
  { name: 'Gold', hex: '#c9a227' },
  { name: 'Green', hex: '#138a43' },
  { name: 'Dark green', hex: '#0b4d2c' },
  { name: 'Teal', hex: '#0f8b8d' },
  { name: 'Sky blue', hex: '#6cabdd' },
  { name: 'Blue', hex: '#1c4cb5' },
  { name: 'Navy', hex: '#1f3b73' },
  { name: 'Purple', hex: '#5b2a86' },
  { name: 'Pink', hex: '#f49ac1' },
  { name: 'Brown', hex: '#6b4226' },
];

/** The kit colour's name if hex is one of them, otherwise null. */
export function kitColorName(hex: string): string | null {
  const h = hex.toLowerCase();
  return KIT_COLORS.find((c) => c.hex === h)?.name ?? null;
}

/* ---------- colour maths ---------- */

type Lab = [number, number, number];

function toLinear(c: number) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

/** sRGB (0–255) to OKLab, where distances match how different colours look. */
export function oklab(r: number, g: number, b: number): Lab {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** How different two colours look. lightWeight < 1 forgives light/shadow differences. */
function distance(a: Lab, b: Lab, lightWeight = 1) {
  return Math.hypot((a[0] - b[0]) * lightWeight, a[1] - b[1], a[2] - b[2]);
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r: number, g: number, b: number) {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

/**
 * Keeps the photo's real colour, except that whites and blacks are never quite pure in a
 * photo (shadows, lighting), so near-white becomes white and near-black becomes black.
 */
function tidy(r: number, g: number, b: number) {
  const [l, a, bb] = oklab(r, g, b);
  const chroma = Math.hypot(a, bb);
  if (l > 0.86 && chroma < 0.035) return '#ffffff';
  if (l < 0.22 && chroma < 0.035) return '#111111';
  return rgbToHex(r, g, b);
}

/* ---------- reading colours from a photo ---------- */

interface Cluster {
  lab: Lab;
  r: number;
  g: number;
  b: number;
  count: number;
}

/** Groups similar colours. Buckets are visited from most to least common. */
function cluster(buckets: Map<number, { r: number; g: number; b: number; count: number }>) {
  const clusters: Cluster[] = [];
  const sorted = [...buckets.values()].sort((x, y) => y.count - x.count);
  for (const bk of sorted) {
    const lab = oklab(bk.r / bk.count, bk.g / bk.count, bk.b / bk.count);
    const home = clusters.find((c) => distance(c.lab, lab, 0.5) < 0.09);
    if (home) {
      home.r += bk.r;
      home.g += bk.g;
      home.b += bk.b;
      home.count += bk.count;
    } else {
      clusters.push({ lab, r: bk.r, g: bk.g, b: bk.b, count: bk.count });
    }
  }
  for (const c of clusters) c.lab = oklab(c.r / c.count, c.g / c.count, c.b / c.count);
  return clusters.sort((x, y) => y.count - x.count);
}

function add(
  buckets: Map<number, { r: number; g: number; b: number; count: number }>,
  r: number,
  g: number,
  b: number,
) {
  const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
  const bk = buckets.get(key);
  if (bk) {
    bk.r += r;
    bk.g += g;
    bk.b += b;
    bk.count++;
  } else buckets.set(key, { r, g, b, count: 1 });
}

/**
 * Finds a shirt's main and second colour in a photo's pixels (RGBA, like canvas
 * getImageData). The backdrop is found by spreading inwards from the photo's edges through
 * the edge colours, so a white logo on the shirt still counts even on a white backdrop. If
 * that leaves almost nothing (a close-up), the middle of the photo is used instead.
 */
export function pickKitColors(
  data: Uint8ClampedArray,
  width: number,
  height: number,
): { primary: string; secondary: string } | null {
  const total = width * height;
  const labs: (Lab | null)[] = new Array(total);
  const edge = new Map<number, { r: number; g: number; b: number; count: number }>();
  for (let p = 0; p < total; p++) {
    const i = p * 4;
    if (data[i + 3] < 128) {
      labs[p] = null; // transparent
      continue;
    }
    labs[p] = oklab(data[i], data[i + 1], data[i + 2]);
    const x = p % width;
    const y = (p - x) / width;
    if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
      add(edge, data[i], data[i + 1], data[i + 2]);
    }
  }

  // Spread from the edges through anything close to a common edge colour.
  const edgeClusters = cluster(edge);
  const edgeTotal = edgeClusters.reduce((n, c) => n + c.count, 0) || 1;
  const background = edgeClusters.filter((c) => c.count / edgeTotal > 0.1).map((c) => c.lab);
  const isBackdrop = (lab: Lab | null) =>
    !lab || background.some((bg) => distance(lab, bg, 0.5) < 0.07);
  const seen = new Uint8Array(total);
  const queue: number[] = [];
  for (let p = 0; p < total; p++) {
    const x = p % width;
    const y = (p - x) / width;
    const onEdge = x === 0 || y === 0 || x === width - 1 || y === height - 1;
    if (onEdge && isBackdrop(labs[p])) {
      seen[p] = 1;
      queue.push(p);
    }
  }
  while (queue.length) {
    const p = queue.pop()!;
    const x = p % width;
    for (const q of [p - width, p + width, x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1]) {
      if (q < 0 || q >= total || seen[q] || !isBackdrop(labs[q])) continue;
      seen[q] = 1;
      queue.push(q);
    }
  }

  const inMiddle = (p: number) => {
    const fx = (p % width) / width;
    const fy = Math.floor(p / width) / height;
    return fx >= 0.2 && fx < 0.8 && fy >= 0.15 && fy < 0.85;
  };
  let shirt: number[] = [];
  for (let p = 0; p < total; p++) if (!seen[p] && labs[p]) shirt.push(p);
  if (shirt.length < total * 0.15) {
    shirt = [];
    for (let p = 0; p < total; p++) if (labs[p] && inMiddle(p)) shirt.push(p);
  }
  if (!shirt.length) return null;

  const buckets = new Map<number, { r: number; g: number; b: number; count: number }>();
  for (const p of shirt) add(buckets, data[p * 4], data[p * 4 + 1], data[p * 4 + 2]);
  const clusters = cluster(buckets);
  const main = clusters[0];
  const second = clusters.find(
    (c) => c !== main && c.count / shirt.length >= 0.03 && distance(c.lab, main.lab, 0.6) > 0.16,
  );

  const avg = (c: Cluster) => tidy(c.r / c.count, c.g / c.count, c.b / c.count);
  const primary = avg(main);
  // No clear second colour: use white on dark shirts and navy on light ones.
  const contrast = main.lab[0] > 0.65 ? '#1f3b73' : '#ffffff';
  const secondary = second ? avg(second) : contrast;
  return { primary, secondary: secondary === primary ? contrast : secondary };
}
