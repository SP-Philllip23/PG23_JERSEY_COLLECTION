import {
  Camera,
  ImagePlus,
  CalendarDays,
  Check,
  Crown,
  KeyRound,
  TriangleAlert,
  LoaderCircle,
  LogOut,
  Mail,
  MailCheck,
  Terminal,
  Shirt,
  Trash2,
  UserRound,
} from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { FormError, PasswordField, PasswordStrength, passwordOk } from '../components/AuthShell';
import { Avatar } from '../components/Avatar';
import { AutoBackupCard } from '../components/AutoBackupCard';
import { BackupCard } from '../components/BackupCard';
import { ProfileCover } from '../components/ProfileCover';
import { PublicProfileCard } from '../components/PublicProfileCard';
import { AvatarCropper } from '../components/AvatarCropper';
import { useAuth } from '../lib/auth';
import { collectionStats, formatDate } from '../lib/format';
import { api } from '../lib/api';
import { IMAGE_ACCEPT, coverFromImage, loadImage } from '../lib/image';
import type { User } from '../lib/types';
import { useJerseys } from '../lib/useJerseys';

function Detail({
  icon,
  label,
  children,
}: {
  icon: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 border-b border-fg/[0.06] py-4 last:border-0">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-fg/[0.04] text-ink-400">
        {icon}
      </span>
      <div className="min-w-0">
        <dt className="text-xs font-semibold uppercase tracking-wider text-ink-400">{label}</dt>
        <dd className="mt-0.5 truncate text-sm font-medium text-ink-100">{children}</dd>
      </div>
    </div>
  );
}

export function ProfilePage() {
  const { user, ready } = useAuth();
  if (!ready) return <div className="card mx-auto h-96 max-w-3xl animate-pulse" />;
  if (!user) return <Navigate to="/login?next=/profile" replace />;
  return <Profile user={user} />;
}

function Profile({ user }: { user: User }) {
  const { updateName, updateAvatar, updateCover, logout, refresh } = useAuth();
  const navigate = useNavigate();
  const { jerseys, reload: reloadJerseys } = useJerseys('mine');
  const [name, setName] = useState(user.name);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fileInput = useRef<HTMLInputElement>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [cropping, setCropping] = useState<ImageBitmap | null>(null);

  const coverInput = useRef<HTMLInputElement>(null);
  const [coverBusy, setCoverBusy] = useState(false);

  const changeCover = async (file: File | null) => {
    setCoverBusy(true);
    setPhotoError(null);
    try {
      if (file) {
        const image = await loadImage(file); // iPhone photos take a moment to convert
        try {
          await updateCover(await coverFromImage(image));
        } finally {
          image.close();
        }
      } else {
        await updateCover(null);
      }
    } catch (err) {
      setPhotoError((err as Error).message);
    } finally {
      setCoverBusy(false);
    }
  };

  const closeCropper = () => {
    cropping?.close();
    setCropping(null);
  };

  const changePhoto = async (image: Blob | null) => {
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      await updateAvatar(image);
    } catch (err) {
      setPhotoError((err as Error).message);
    } finally {
      setPhotoBusy(false);
    }
  };

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError(null);
    setPhotoBusy(true); // iPhone photos take a moment to convert
    loadImage(file)
      .then(setCropping, (err: Error) => setPhotoError(err.message))
      .finally(() => setPhotoBusy(false));
  };

  const trimmed = name.trim();
  const changed = trimmed !== user.name;
  const stats = collectionStats(jerseys);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!trimmed) {
      setError('Enter your name.');
      return;
    }
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      await updateName(trimmed);
      setName(trimmed);
      setSaved(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {cropping && (
        <AvatarCropper
          image={cropping}
          onCancel={closeCropper}
          onConfirm={(blob) => {
            closeCropper();
            changePhoto(blob);
          }}
        />
      )}
      {/* Header card */}
      <section className="card relative overflow-hidden">
        <ProfileCover coverUrl={user.coverUrl} jerseys={jerseys}>
          <div className="absolute left-3 top-3 flex gap-2">
            <button
              type="button"
              className="flex items-center gap-1.5 rounded-lg bg-black/45 px-3 py-2 text-xs font-semibold text-white backdrop-blur transition hover:bg-black/65 disabled:opacity-50"
              onClick={() => coverInput.current?.click()}
              disabled={coverBusy}
            >
              {coverBusy ? <LoaderCircle size={15} className="animate-spin" /> : <ImagePlus size={15} />}
              {user.coverUrl ? 'Change cover' : 'Add cover'}
            </button>
            {user.coverUrl && (
              <button
                type="button"
                className="flex items-center rounded-lg bg-black/45 p-2 text-white backdrop-blur transition hover:bg-black/65 disabled:opacity-50"
                onClick={() => confirm('Remove your cover picture? Your shirts will show there instead.') && changeCover(null)}
                disabled={coverBusy}
                title="Remove cover picture"
                aria-label="Remove cover picture"
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
          <input
            ref={coverInput}
            type="file"
            accept={IMAGE_ACCEPT}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) changeCover(file);
            }}
          />
        </ProfileCover>
        <div className="px-6 pb-6 sm:px-8">
          <div className="-mt-12 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={photoBusy}
                className="group relative shrink-0 rounded-2xl border-4 border-ink-850 shadow-xl"
                title={user.avatarUrl ? 'Change profile picture' : 'Add a profile picture'}
                aria-label={user.avatarUrl ? 'Change profile picture' : 'Add a profile picture'}
              >
                <Avatar user={user} className="h-24 w-24 rounded-xl text-3xl" />
                <span
                  className={`absolute inset-0 flex items-center justify-center rounded-xl bg-ink-950/60 text-white transition ${
                    photoBusy
                      ? 'opacity-100'
                      : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
                  }`}
                >
                  {photoBusy ? (
                    <LoaderCircle size={24} className="animate-spin" />
                  ) : (
                    <Camera size={24} />
                  )}
                </span>
                <span className="absolute -bottom-1.5 -right-1.5 flex h-8 w-8 items-center justify-center rounded-full border-2 border-ink-850 bg-pitch-500 text-on-accent">
                  <Camera size={15} />
                </span>
              </button>
              <input
                ref={fileInput}
                type="file"
                accept={IMAGE_ACCEPT}
                className="hidden"
                onChange={onPick}
              />
              <div className="mt-14 min-w-0">
                <h1 className="display text-4xl leading-none">{user.name}</h1>
                <p className="mt-1.5 flex items-center gap-2 text-sm text-ink-400">
                  {user.role === 'owner' ? (
                    <span className="chip border-gold-400/30 text-gold-400">
                      <Crown size={12} /> Site owner
                    </span>
                  ) : (
                    <span className="chip">Member</span>
                  )}
                  <button
                    type="button"
                    className="font-semibold text-pitch-400 hover:text-pitch-300 disabled:opacity-50"
                    onClick={() => fileInput.current?.click()}
                    disabled={photoBusy}
                  >
                    {user.avatarUrl ? 'Change photo' : 'Add photo'}
                  </button>
                  {user.avatarUrl && (
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 text-ink-400 hover:text-red-300 disabled:opacity-50"
                      onClick={() => confirm('Remove your profile picture?') && changePhoto(null)}
                      disabled={photoBusy}
                    >
                      <Trash2 size={13} /> Remove
                    </button>
                  )}
                </p>
              </div>
            </div>
            <Link to="/collection" className="btn-ghost self-start sm:mt-14">
              <Shirt size={16} /> My collection
            </Link>
          </div>

          {photoError && (
            <div className="mt-5">
              <FormError message={photoError} />
            </div>
          )}

          <div className="mt-6 grid grid-cols-3 divide-x divide-fg/[0.06] rounded-xl border border-fg/[0.06]">
            {[
              [stats.total, 'Jerseys'],
              [stats.clubs, 'Clubs'],
              [stats.signed, 'Signed'],
            ].map(([value, label]) => (
              <div key={label} className="py-4 text-center">
                <div className="display text-3xl">{value}</div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-ink-400">
                  {label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="grid gap-6 md:grid-cols-[1.2fr_1fr]">
        {/* Edit name */}
        <form onSubmit={submit} className="card p-6 sm:p-8" noValidate>
          <h2 className="display text-2xl">Your name</h2>
          <p className="mt-1 text-sm text-ink-400">This is how you appear across the app.</p>
          <div className="mt-6 space-y-4">
            <FormError message={error} />
            <label className="block">
              <span className="label">Display name</span>
              <input
                className="field !py-3"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setSaved(false);
                }}
                maxLength={60}
                autoComplete="name"
              />
              <span className="mt-1.5 block text-right text-xs text-ink-400">{name.length}/60</span>
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <button className="btn-primary" disabled={busy || !changed || !trimmed}>
                {busy ? 'Saving…' : 'Save changes'}
              </button>
              {changed && !busy && (
                <button type="button" className="btn-ghost" onClick={() => setName(user.name)}>
                  Cancel
                </button>
              )}
              {saved && !changed && (
                <span
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-pitch-300"
                  role="status"
                >
                  <Check size={16} /> Saved
                </span>
              )}
            </div>
          </div>
        </form>

        {/* Account details */}
        <section className="card p-6 sm:p-8">
          <h2 className="display text-2xl">Account</h2>
          <dl className="mt-3">
            <Detail icon={<UserRound size={18} />} label="Name">
              {user.name}
            </Detail>
            <Detail icon={<Mail size={18} />} label="Email">
              {user.email}
            </Detail>
            <Detail icon={<CalendarDays size={18} />} label="Member since">
              {formatDate(user.createdAt)}
            </Detail>
          </dl>
          <button
            className="btn-ghost mt-4 w-full"
            onClick={async () => {
              await logout();
              navigate('/');
            }}
          >
            <LogOut size={16} /> Log out
          </button>
        </section>
      </div>

      <PublicProfileCard user={user} />

      <ChangeEmail user={user} />

      <ChangePassword />

      <BackupCard
        onRestored={() => {
          reloadJerseys();
          refresh().catch(() => undefined);
        }}
      />

      {user.role === 'owner' && <AutoBackupCard />}

      <DangerZone
        user={user}
        jerseyCount={jerseys.length}
        photoCount={jerseys.reduce((n, j) => n + j.photos.length, 0)}
      />
    </div>
  );
}

function DangerZone({
  user,
  jerseyCount,
  photoCount,
}: {
  user: User;
  jerseyCount: number;
  photoCount: number;
}) {
  const [open, setOpen] = useState(false);
  return (
    <section className="card border-red-500/25 p-6 sm:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-red-300">
            <TriangleAlert size={18} />
          </span>
          <div>
            <h2 className="display text-2xl text-red-200">Danger zone</h2>
            <p className="mt-1 text-sm text-ink-400">
              Permanently delete your account and everything in it. This can’t be undone.
            </p>
          </div>
        </div>
        <button className="btn-danger shrink-0" onClick={() => setOpen(true)}>
          <Trash2 size={15} /> Delete account
        </button>
      </div>
      {open && (
        <DeleteAccountDialog
          user={user}
          jerseyCount={jerseyCount}
          photoCount={photoCount}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}

function DeleteAccountDialog({
  user,
  jerseyCount,
  photoCount,
  onClose,
}: {
  user: User;
  jerseyCount: number;
  photoCount: number;
  onClose: () => void;
}) {
  const { deleteAccount } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [busy, onClose]);

  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const losses = [
    `Your account (${user.email})`,
    jerseyCount ? `${plural(jerseyCount, 'jersey')} in your collection` : 'Your collection',
    ...(photoCount ? [plural(photoCount, 'jersey photo')] : []),
    ...(user.avatarUrl ? ['Your profile picture'] : []),
    ...(user.coverUrl ? ['Your cover picture'] : []),
  ];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError('Enter your password to confirm.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(password);
      navigate('/', { replace: true });
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onPointerDown={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <form
        onSubmit={submit}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-title"
        aria-describedby="delete-desc"
        className="card animate-rise w-full max-w-md !bg-ink-850 p-6 shadow-2xl"
        noValidate
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/10 text-red-300">
          <TriangleAlert size={22} />
        </span>
        <h2 id="delete-title" className="display mt-4 text-3xl">
          Delete your account?
        </h2>
        <p id="delete-desc" className="mt-1 text-sm text-ink-400">
          This is permanent. The following will be deleted straight away and can’t be recovered:
        </p>
        <ul className="mt-4 space-y-2 rounded-xl border border-red-500/20 bg-red-500/[0.06] p-4 text-sm text-ink-100">
          {losses.map((l) => (
            <li key={l} className="flex gap-2">
              <Trash2 size={14} className="mt-0.5 shrink-0 text-red-300" /> {l}
            </li>
          ))}
        </ul>
        {user.role === 'owner' && (
          <p className="mt-4 flex gap-2 rounded-xl border border-gold-400/25 bg-gold-400/10 p-3 text-sm text-gold-400">
            <Crown size={16} className="mt-0.5 shrink-0" />
            You’re the site owner. The public PG23 Collection on the home page will be empty, and
            the next person to sign up becomes the new owner.
          </p>
        )}
        <div className="mt-5 space-y-4">
          <FormError message={error} />
          <PasswordField
            label="Enter your password to confirm"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            autoFocus
          />
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose} disabled={busy}>
            Keep my account
          </button>
          <button
            className="btn !bg-red-600 text-white hover:!bg-red-500"
            disabled={busy || !password}
          >
            <Trash2 size={15} />
            {busy ? 'Deleting…' : 'Delete forever'}
          </button>
        </div>
      </form>
    </div>
  );
}

function ChangeEmail({ user }: { user: User }) {
  const { applyUser } = useAuth();
  const [newEmail, setNewEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Whether the last link was actually emailed, or printed in the server's terminal.
  const [emailEnabled, setEmailEnabled] = useState(true);

  const trimmed = newEmail.trim();
  const errors = {
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)
      ? 'Enter a valid email address.'
      : trimmed.toLowerCase() === user.email
        ? 'That’s already your email address.'
        : null,
    password: !password ? 'Enter your password to confirm.' : null,
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (errors.email || errors.password) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api.changeEmail(trimmed, password);
      applyUser(r.user);
      setEmailEnabled(r.emailEnabled);
      setNewEmail('');
      setPassword('');
      setTouched(false);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    setBusy(true);
    setError(null);
    try {
      applyUser((await api.cancelEmailChange()).user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card p-6 sm:p-8" noValidate>
      <div className="flex items-start gap-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pitch-500/10 text-pitch-400">
          <Mail size={18} />
        </span>
        <div>
          <h2 className="display text-2xl">Change email</h2>
          <p className="mt-1 text-sm text-ink-400">
            You log in with <strong className="font-semibold text-ink-100">{user.email}</strong>.
            We’ll send a link to the new address, and the change happens once you open it.
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-5">
        <FormError message={error} />

        {user.pendingEmail && (
          <div className="rounded-xl border border-pitch-500/30 bg-pitch-500/10 p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex gap-2.5 text-sm text-ink-300">
                <MailCheck size={18} className="mt-0.5 shrink-0 text-pitch-300" />
                <span>
                  Waiting for you to confirm{' '}
                  <strong className="font-semibold text-ink-100">{user.pendingEmail}</strong>. Open
                  the link we sent there within 1 hour. Until then, keep using your current email.
                </span>
              </p>
              <button
                type="button"
                className="btn-ghost shrink-0 !py-2"
                onClick={cancel}
                disabled={busy}
              >
                Cancel change
              </button>
            </div>
            {!emailEnabled && (
              <p className="mt-3 flex gap-2.5 border-t border-fg/[0.06] pt-3 text-sm text-gold-400">
                <Terminal size={16} className="mt-0.5 shrink-0" />
                Email isn’t set up on this server yet, so the link was printed in the terminal
                window where the app is running.
              </p>
            )}
          </div>
        )}

        <div className="grid gap-5 md:grid-cols-2">
          <label className="block">
            <span className="label">New email</span>
            <input
              type="email"
              className={`field !py-3 ${touched && errors.email ? '!border-red-400/60' : ''}`}
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              aria-invalid={touched && !!errors.email}
            />
            {touched && errors.email && (
              <span className="mt-1.5 block text-xs text-red-300">{errors.email}</span>
            )}
          </label>
          <PasswordField
            label="Current password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            error={touched ? errors.password : null}
          />
        </div>
        <button className="btn-primary" disabled={busy}>
          {busy ? 'Sending…' : user.pendingEmail ? 'Send a new link' : 'Send confirmation link'}
        </button>
      </div>
    </form>
  );
}

function ChangePassword() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const errors = {
    current: !current ? 'Enter your current password.' : null,
    next: !passwordOk(next)
      ? 'Your new password needs to meet the rules below.'
      : next === current
        ? 'Choose a password that’s different from your current one.'
        : null,
    confirm: confirm !== next ? 'The passwords don’t match.' : null,
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    setDone(false);
    if (errors.current || errors.next || errors.confirm) return;
    setBusy(true);
    setError(null);
    try {
      await api.changePassword(current, next);
      setCurrent('');
      setNext('');
      setConfirm('');
      setTouched(false);
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="card p-6 sm:p-8" noValidate>
      <div className="flex items-start gap-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pitch-500/10 text-pitch-400">
          <KeyRound size={18} />
        </span>
        <div>
          <h2 className="display text-2xl">Change password</h2>
          <p className="mt-1 text-sm text-ink-400">
            You’ll stay logged in here. Any other devices using your account will be logged out.
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-5">
        <FormError message={error} />
        {done && (
          <div
            role="status"
            className="flex items-center gap-2 rounded-xl border border-pitch-500/30 bg-pitch-500/10 px-4 py-3 text-sm text-pitch-300"
          >
            <Check size={16} /> Your password has been changed.
          </div>
        )}
        <div className="max-w-md">
          <PasswordField
            label="Current password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            autoComplete="current-password"
            error={touched ? errors.current : null}
          />
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <PasswordField
            label="New password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            autoComplete="new-password"
            error={touched ? errors.next : null}
            extra={<PasswordStrength password={next} />}
          />
          <PasswordField
            label="Confirm new password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            error={touched || (confirm && confirm.length >= next.length) ? errors.confirm : null}
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn-primary" disabled={busy}>
            {busy ? 'Changing…' : 'Change password'}
          </button>
          <Link
            to="/forgot-password"
            className="text-sm font-semibold text-pitch-400 hover:text-pitch-300"
          >
            Forgot your current password?
          </Link>
        </div>
      </div>
    </form>
  );
}
