import { Check, Copy, Eye, Globe, Lock } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import type { User } from '../lib/types';
import { FormError } from './AuthShell';

/** Suggests a link name from a person's name: "Phillip G" -> "phillip-g". */
const suggest = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30);

export function PublicProfileCard({ user }: { user: User }) {
  const { applyUser } = useAuth();
  const [isPublic, setIsPublic] = useState(user.isPublic);
  const [handle, setHandle] = useState(user.handle ?? suggest(user.name));
  const [bio, setBio] = useState(user.bio ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  const link = `${location.origin}/u/${user.handle ?? ''}`;
  const changed =
    isPublic !== user.isPublic || handle.trim().toLowerCase() !== (user.handle ?? '') || bio.trim() !== (user.bio ?? '');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const r = await api.updatePublicProfile({ isPublic, handle: handle.trim(), bio: bio.trim() });
      applyUser(r.user);
      setHandle(r.user.handle ?? '');
      setBio(r.user.bio ?? '');
      setSaved(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <form onSubmit={submit} className="card p-6 sm:p-8" noValidate>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pitch-500/10 text-pitch-400">
            {user.isPublic ? <Globe size={18} /> : <Lock size={18} />}
          </span>
          <div>
            <h2 className="display text-2xl">Public collection</h2>
            <p className="mt-1 text-sm text-ink-400">
              Share your shirts with other fans on your own page. Prices you paid always stay
              private. Your wishlist and email are never shown.
            </p>
          </div>
        </div>
        {/* The on/off switch */}
        <button
          type="button"
          role="switch"
          aria-checked={isPublic}
          aria-label="Share my collection publicly"
          onClick={() => setIsPublic((v) => !v)}
          className={`relative h-7 w-12 shrink-0 rounded-full transition ${isPublic ? 'bg-pitch-500' : 'bg-fg/15'}`}
        >
          <span
            className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${isPublic ? 'left-6' : 'left-1'}`}
          />
        </button>
      </div>

      {user.isPublic && user.handle && (
        <div className="mt-5 flex flex-wrap items-center gap-2 rounded-xl border border-pitch-500/30 bg-pitch-500/10 p-3 text-sm">
          <Globe size={16} className="text-pitch-300" />
          <span className="min-w-0 flex-1 truncate font-medium text-ink-100">{link}</span>
          <button type="button" className="btn-ghost !px-3 !py-1.5" onClick={copy}>
            {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy link'}
          </button>
          <Link to={`/u/${user.handle}`} className="btn-ghost !px-3 !py-1.5">
            <Eye size={14} /> View
          </Link>
        </div>
      )}

      <div className="mt-6 space-y-5">
        <FormError message={error} />
        <div className="grid gap-5 md:grid-cols-2">
          <label className="block">
            <span className="label">Link name</span>
            <span className="flex items-center rounded-xl border border-fg/10 bg-ink-950/60 focus-within:border-pitch-500/70 focus-within:ring-2 focus-within:ring-pitch-500/25">
              <span className="pl-3.5 text-sm text-ink-400">/u/</span>
              <input
                className="w-full bg-transparent py-2.5 pr-3.5 text-sm text-ink-100 outline-none"
                value={handle}
                onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                maxLength={30}
                placeholder="your-name"
                spellCheck={false}
              />
            </span>
            <span className="mt-1.5 block text-xs text-ink-400">Letters, numbers, - and _</span>
          </label>
          <label className="block">
            <span className="label">Short bio</span>
            <input
              className="field"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={160}
              placeholder="United fan since ’99. Mostly number 7s."
            />
            <span className="mt-1.5 block text-right text-xs text-ink-400">{bio.length}/160</span>
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn-primary" disabled={busy || !changed}>
            {busy ? 'Saving…' : 'Save'}
          </button>
          {saved && !changed && (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-pitch-300" role="status">
              <Check size={16} /> {user.isPublic ? 'Your collection is public' : 'Your collection is private'}
            </span>
          )}
        </div>
      </div>
    </form>
  );
}
