import {
  ArrowLeft,
  CircleAlert,
  CircleCheck,
  Download,
  FileSpreadsheet,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { FormError } from '../components/AuthShell';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { parseCsv, toCsv } from '../lib/csv';
import { FIELD_LABEL, mapHeaders, rowsToJerseys, TEMPLATE } from '../lib/importRows';
import type { ImportResult } from '../lib/types';

function downloadTemplate() {
  const blob = new Blob(['﻿' + toCsv(TEMPLATE)], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'pg23-jersey-template.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}

export function ImportPage() {
  const { user, ready } = useAuth();
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [table, setTable] = useState<string[][] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [dragging, setDragging] = useState(false);

  const parsed = useMemo(() => {
    if (!table || table.length < 2) return null;
    const fields = mapHeaders(table[0]);
    return { headers: table[0], fields, rows: rowsToJerseys(table.slice(1), fields) };
  }, [table]);

  if (ready && !user) return <Navigate to="/login?next=/import" replace />;

  const read = async (file: File) => {
    setError(null);
    setResult(null);
    if (/\.(xlsx?|numbers|ods)$/i.test(file.name)) {
      setError(
        'That’s a spreadsheet file. In Excel, choose File → Save As → “CSV UTF-8”, then pick the CSV file here.',
      );
      return;
    }
    const rows = parseCsv(await file.text());
    if (rows.length < 2) {
      setError('That file needs a heading row (Club, Season, …) and at least one jersey below it.');
      return;
    }
    setFileName(file.name);
    setTable(rows);
  };

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (f) read(f);
  };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) read(f);
  };

  const importable = parsed?.rows.filter((r) => r.problems.length === 0) ?? [];
  const withProblems = parsed?.rows.filter((r) => r.problems.length > 0) ?? [];
  const mapped = parsed?.fields.filter(Boolean) as string[] | undefined;
  const missingRequired =
    parsed && (!parsed.fields.includes('club') || !parsed.fields.includes('season'));

  const doImport = async () => {
    setBusy(true);
    setError(null);
    try {
      setResult(await api.importJerseys(importable.map((r) => r.input)));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <button
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-ink-100"
      >
        <ArrowLeft size={16} /> Back
      </button>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-pitch-400">
          Bulk signing
        </p>
        <h1 className="display mt-2 text-5xl leading-[0.95]">Import from a spreadsheet</h1>
        <p className="mt-3 max-w-2xl text-ink-300">
          Already keep a list of your shirts? Save it as a CSV file and add them all at once. Only
          Club and Season are needed; shirts already in your collection are skipped.
        </p>
      </div>

      {result ? (
        <section className="card p-8 text-center">
          <CircleCheck size={40} className="mx-auto text-pitch-400" />
          <h2 className="display mt-3 text-3xl">
            {result.added} {result.added === 1 ? 'jersey' : 'jerseys'} added
          </h2>
          <p className="mt-1 text-sm text-ink-400">
            {result.skipped > 0 && `${result.skipped} were already in your collection. `}
            {withProblems.length + result.errors.length > 0 &&
              `${withProblems.length + result.errors.length} rows had problems and were left out.`}
          </p>
          {result.errors.length > 0 && (
            <ul className="mx-auto mt-3 max-w-md text-left text-sm text-gold-400">
              {result.errors.slice(0, 5).map((e) => (
                <li key={e.row}>
                  Row {importable[e.row - 1]?.line ?? e.row}: {e.message}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-6 flex justify-center gap-2">
            <Link to="/collection" className="btn-primary">
              See my collection
            </Link>
            <button
              className="btn-ghost"
              onClick={() => {
                setResult(null);
                setTable(null);
                setFileName(null);
              }}
            >
              Import another file
            </button>
          </div>
        </section>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-[1fr_auto]">
            <button
              type="button"
              onClick={() => input.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={`card flex flex-col items-center justify-center gap-2 border-2 border-dashed p-8 text-center transition ${
                dragging ? '!border-pitch-500/60 bg-pitch-500/5' : 'hover:border-fg/20'
              }`}
            >
              <Upload size={28} className="text-pitch-400" />
              <span className="font-semibold text-ink-100">
                {fileName ? `Loaded ${fileName}` : 'Choose a CSV file or drop it here'}
              </span>
              <span className="text-sm text-ink-400">
                {fileName
                  ? 'Choose another file to replace it'
                  : 'From Excel: File → Save As → CSV UTF-8'}
              </span>
            </button>
            <div className="card flex flex-col justify-center gap-3 p-6 md:w-72">
              <FileSpreadsheet size={22} className="text-pitch-400" />
              <p className="text-sm text-ink-300">
                Not sure how to lay it out? Start from the template: one shirt per row.
              </p>
              <button className="btn-ghost" onClick={downloadTemplate}>
                <Download size={16} /> Download template
              </button>
            </div>
            <input
              ref={input}
              type="file"
              accept=".csv,.tsv,.txt,text/csv"
              className="hidden"
              onChange={onPick}
            />
          </div>

          <FormError message={error} />

          {parsed && (
            <section className="card overflow-hidden">
              <div className="flex flex-col gap-3 border-b border-fg/[0.06] p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="display text-2xl">Preview</h2>
                  <p className="text-sm text-ink-400">
                    {importable.length} ready to import
                    {withProblems.length > 0 && `, ${withProblems.length} with problems (left out)`}
                    {mapped &&
                      ` · using columns: ${mapped.map((f) => FIELD_LABEL[f as keyof typeof FIELD_LABEL]).join(', ')}`}
                  </p>
                </div>
                <button
                  className="btn-primary shrink-0"
                  onClick={doImport}
                  disabled={busy || importable.length === 0}
                >
                  {busy
                    ? 'Importing…'
                    : `Import ${importable.length} ${importable.length === 1 ? 'jersey' : 'jerseys'}`}
                </button>
              </div>
              {missingRequired && (
                <p className="flex gap-2 border-b border-fg/[0.06] bg-gold-400/10 p-4 text-sm text-gold-400">
                  <CircleAlert size={16} className="mt-0.5 shrink-0" />
                  The file needs columns called “Club” and “Season”. Check the heading row, or start
                  from the template.
                </p>
              )}
              <div className="max-h-[28rem] overflow-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-ink-850">
                    <tr className="text-left text-xs uppercase tracking-wider text-ink-400">
                      <th className="px-4 py-2.5 font-semibold">Row</th>
                      <th className="px-4 py-2.5 font-semibold">Club</th>
                      <th className="px-4 py-2.5 font-semibold">Season</th>
                      <th className="px-4 py-2.5 font-semibold">Kit</th>
                      <th className="px-4 py-2.5 font-semibold">Player</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Price</th>
                      <th className="px-4 py-2.5 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsed.rows.map((r) => (
                      <tr key={r.line} className="border-t border-fg/[0.06]">
                        <td className="px-4 py-2 tabular-nums text-ink-400">{r.line}</td>
                        <td className="px-4 py-2 font-medium text-ink-100">
                          {r.input.club || '—'}
                        </td>
                        <td className="px-4 py-2 text-ink-300">{r.input.season || '—'}</td>
                        <td className="px-4 py-2 text-ink-300">{r.input.kitType}</td>
                        <td className="px-4 py-2 text-ink-300">
                          {[r.input.playerName, r.input.playerNumber && `#${r.input.playerNumber}`]
                            .filter(Boolean)
                            .join(' ') || '—'}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums text-ink-300">
                          {r.input.pricePaid ?? '—'}
                        </td>
                        <td className="px-4 py-2">
                          {r.problems.length === 0 ? (
                            <span className="inline-flex items-center gap-1 text-pitch-300">
                              <CircleCheck size={14} /> Ready
                            </span>
                          ) : (
                            <span className="inline-flex items-start gap-1 text-gold-400">
                              <CircleAlert size={14} className="mt-0.5 shrink-0" />{' '}
                              {r.problems.join('; ')}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
