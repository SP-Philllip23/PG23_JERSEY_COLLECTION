import { Check, Copy, FolderClock, LoaderCircle, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import type { AutoBackupStatus } from '../lib/types';
import { FormError } from './AuthShell';

const size = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Site owner only: the whole-site backups the server saves on a schedule. */
export function AutoBackupCard() {
  const [status, setStatus] = useState<AutoBackupStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    api.autoBackups().then(setStatus, (e: Error) => setError(e.message));
  }, []);

  const runNow = async () => {
    setBusy(true);
    setError(null);
    try {
      setStatus(await api.runAutoBackup());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!status) return;
    await navigator.clipboard.writeText(status.folder);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const latest = status?.backups[0];

  return (
    <section className="card p-6 sm:p-8">
      <div className="flex items-start gap-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pitch-500/10 text-pitch-400">
          <FolderClock size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="display text-2xl">Automatic backups</h2>
          <p className="mt-1 text-sm text-ink-400">
            As the site owner, the app saves a copy of everything (every account, jersey and photo)
            to a folder on this computer.{' '}
            {status &&
              (status.everyDays
                ? `It runs every ${status.everyDays === 1 ? 'day' : `${status.everyDays} days`} and keeps the latest ${status.keep}.`
                : 'Automatic backups are switched off (BACKUP_EVERY_DAYS=0 in server/.env).')}
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-4">
        <FormError message={error} />
        {status && (
          <>
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-fg/10 bg-ink-950/40 p-3 text-sm">
              <span className="text-ink-400">Folder</span>
              <code className="min-w-0 flex-1 truncate text-ink-100">{status.folder}</code>
              <button type="button" className="btn-ghost !px-3 !py-1.5" onClick={copy}>
                {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy'}
              </button>
            </div>

            {status.backups.length ? (
              <ul className="divide-y divide-fg/[0.06] rounded-xl border border-fg/10">
                {status.backups.map((b) => (
                  <li key={b.name} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                    <span className="truncate text-ink-100">{when(b.createdAt)}</span>
                    <span className="shrink-0 text-ink-400">{size(b.size)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-ink-400">No automatic backups yet.</p>
            )}
          </>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn-primary" onClick={runNow} disabled={busy || !status}>
            {busy ? <LoaderCircle size={16} className="animate-spin" /> : <RefreshCw size={16} />}
            {busy ? 'Backing up…' : 'Back up now'}
          </button>
          {latest && <span className="text-xs text-ink-400">Last backup: {when(latest.createdAt)}</span>}
        </div>
        <p className="text-xs text-ink-400">
          To restore one: stop the app, then unzip the backup into the data folder, replacing what’s there.
        </p>
      </div>
    </section>
  );
}
