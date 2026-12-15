import { toCsv } from './csv';

/** Saves rows as a .csv file that Excel opens with accents intact (UTF-8 with a BOM). */
export function downloadCsv(rows: (string | number)[][], filename: string) {
  const blob = new Blob(['\uFEFF' + toCsv(rows)], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
