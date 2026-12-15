import { DatabaseBackup, Download, FileSpreadsheet, LoaderCircle, Upload } from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { Link } from 'react-router';
import { api } from '../lib/api';
import type { RestoreResult } from '../lib/types';
import { FormError } from './AuthShell';

const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

/** Download a .zip of everything, or add a backup's contents back into the account. */
export function BackupCard({ onRestored }: { onRestored: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RestoreResult | null>(null);

  const restore = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await api.restoreBackup(file));
      onRestored();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card p-6 sm:p-8">
      <div className="flex items-start gap-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pitch-500/10 text-pitch-400">
          <DatabaseBackup size={18} />
        </span>
        <div>
          <h2 className="display text-2xl">Backup &amp; restore</h2>
          <p className="mt-1 text-sm text-ink-400">
            Download one file with your jerseys, photos, wishlist and profile picture. Keep it
            somewhere safe, such as a USB stick or your cloud storage. Restoring adds what’s missing
            and never deletes or overwrites anything.
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-4">
        <FormError message={error} />
        {result && (
          <div
            role="status"
            className="rounded-xl border border-pitch-500/30 bg-pitch-500/10 p-4 text-sm text-ink-300"
          >
            <p className="font-semibold text-ink-100">Restore finished</p>
            <ul className="mt-1.5 list-inside list-disc space-y-0.5">
              <li>
                {plural(result.jerseysAdded, 'jersey')} added
                {result.photosAdded > 0 && ` with ${plural(result.photosAdded, 'photo')}`}
                {result.jerseysSkipped > 0 &&
                  `, ${result.jerseysSkipped} already in your collection`}
              </li>
              <li>
                {plural(result.wishesAdded, 'wish', 'wishes')} added to your wishlist
                {result.wishesSkipped > 0 && `, ${result.wishesSkipped} already there`}
              </li>
              {result.memoriesAdded > 0 && (
                <li>{plural(result.memoriesAdded, 'matchday memory', 'matchday memories')} added</li>
              )}
              {result.goalsAdded > 0 && <li>{plural(result.goalsAdded, 'collection goal')} added</li>}
              {result.avatarRestored && <li>Profile picture restored</li>}
              {result.problems.slice(0, 5).map((p) => (
                <li key={p} className="text-gold-400">
                  {p}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <a href={api.backupUrl} className="btn-primary" download>
            <Download size={16} /> Download backup
          </a>
          <button className="btn-ghost" onClick={() => input.current?.click()} disabled={busy}>
            {busy ? <LoaderCircle size={16} className="animate-spin" /> : <Upload size={16} />}
            {busy ? 'Restoring…' : 'Restore from backup'}
          </button>
          <Link to="/import" className="btn-ghost">
            <FileSpreadsheet size={16} /> Import from a spreadsheet
          </Link>
          <input
            ref={input}
            type="file"
            accept=".zip,application/zip"
            className="hidden"
            onChange={restore}
          />
        </div>
      </div>
    </section>
  );
}
