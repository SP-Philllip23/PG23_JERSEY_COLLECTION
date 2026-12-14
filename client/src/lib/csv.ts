/**
 * Parses CSV text (as saved by Excel, Google Sheets or Numbers) into rows of cells.
 * Handles quoted cells with commas, quotes ("") and line breaks inside them, and picks the
 * delimiter automatically: comma, semicolon (European Excel) or tab.
 */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, ''); // Excel adds a byte-order mark
  const firstLine = src.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = [',', ';', '\t'].reduce((best, d) =>
    firstLine.split(d).length > firstLine.split(best).length ? d : best,
  );

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        cell += c;
      }
    } else if (c === '"' && cell === '') {
      quoted = true;
    } else if (c === delimiter) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += c;
    }
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  // Drop rows that are completely empty (blank lines at the end of a sheet).
  return rows.filter((r) => r.some((v) => v.trim() !== ''));
}

/** Turns rows into a CSV file's text, quoting where needed. */
export function toCsv(rows: (string | number)[][]): string {
  const quote = (v: string | number) => {
    const s = String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(quote).join(',')).join('\r\n');
}
