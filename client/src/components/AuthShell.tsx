import { Check, Eye, EyeOff } from 'lucide-react';
import { useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router';
import { JerseyArt } from './JerseyArt';

const PERKS = [
  'Catalogue every shirt by club, season and player',
  'Add photos, or let the app draw the kit in its colours',
  'Search and filter your whole collection in seconds',
];

/** Two-panel page for login and sign-up: a branded pitch panel beside the form. */
export function AuthShell({ title, subtitle, children, footer }: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-fg/[0.07] bg-ink-850/80 shadow-2xl shadow-black/40 lg:mt-4 lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-[#7a0f14] via-[#3a0b10] to-[#07090e] p-10 text-white lg:flex lg:flex-col">
        <svg viewBox="0 0 400 600" className="absolute inset-0 h-full w-full text-white/[0.07]" aria-hidden="true">
          <g fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="20" y="20" width="360" height="560" rx="4" />
            <line x1="20" y1="300" x2="380" y2="300" />
            <circle cx="200" cy="300" r="60" />
            <rect x="110" y="20" width="180" height="90" />
            <rect x="110" y="490" width="180" height="90" />
          </g>
        </svg>
        <div className="relative">
          <Link to="/" className="flex items-center gap-2.5">
            <img src="/favicon.svg" alt="" className="h-9 w-9" />
            <div className="leading-none">
              <div className="display text-xl">PG23</div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/60">
                Jersey Collection
              </div>
            </div>
          </Link>
        </div>
        <div className="relative my-auto py-10">
          <JerseyArt primary="#da291c" secondary="#ffffff" name="Ronaldo" number="7" className="mx-auto h-56 w-56" />
          <h2 className="display mt-6 text-4xl leading-none">Your shirts. Your story.</h2>
          <ul className="mt-5 space-y-2.5">
            {PERKS.map((p) => (
              <li key={p} className="flex gap-2.5 text-sm text-white/75">
                <Check size={16} className="mt-0.5 shrink-0 text-pitch-300" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/50">Every shirt tells a match story.</p>
      </aside>

      <div className="animate-rise p-7 sm:p-12">
        <h1 className="display text-4xl">{title}</h1>
        <p className="mt-1.5 text-sm text-ink-400">{subtitle}</p>
        <div className="mt-8">{children}</div>
        <div className="mt-8 border-t border-fg/[0.06] pt-6 text-center text-sm text-ink-400">{footer}</div>
      </div>
    </div>
  );
}

export function AuthField({ label, error, ...input }: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string | null;
}) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input {...input} className={`field !py-3 ${error ? '!border-red-400/60' : ''}`} aria-invalid={!!error} />
      {error && <span className="mt-1.5 block text-xs text-red-300">{error}</span>}
    </label>
  );
}

export function PasswordField({ label, error, extra, corner, ...input }: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string | null;
  extra?: ReactNode;
  /** Shown at the right end of the label row, e.g. a "Forgot password?" link. */
  corner?: ReactNode;
}) {
  const [show, setShow] = useState(false);
  return (
    <label className="block">
      <span className="flex items-baseline justify-between gap-3">
        <span className="label">{label}</span>
        {corner}
      </span>
      <span className="relative block">
        <input
          {...input}
          type={show ? 'text' : 'password'}
          className={`field !py-3 !pr-11 ${error ? '!border-red-400/60' : ''}`}
          aria-invalid={!!error}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-ink-400 hover:text-ink-100"
          aria-label={show ? 'Hide password' : 'Show password'}
        >
          {show ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </span>
      {extra}
      {error && <span className="mt-1.5 block text-xs text-red-300">{error}</span>}
    </label>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">
      {message}
    </div>
  );
}

/** Where to go after logging in: the ?next= path if it is a page of this app. */
export function nextPath(params: URLSearchParams) {
  const next = params.get('next');
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/collection';
}

// These match the rules the server checks for new passwords.
const RULES = [
  { label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
  { label: 'A letter', test: (p: string) => /[A-Za-z]/.test(p) },
  { label: 'A number', test: (p: string) => /[0-9]/.test(p) },
];

const STRENGTH = [
  { label: 'Too weak', color: 'bg-red-400' },
  { label: 'Weak', color: 'bg-red-400' },
  { label: 'Fair', color: 'bg-gold-400' },
  { label: 'Good', color: 'bg-pitch-400' },
  { label: 'Strong', color: 'bg-pitch-400' },
];

export const passwordOk = (p: string) => RULES.every((r) => r.test(p));

function strength(p: string) {
  if (!p) return 0;
  let score = RULES.filter((r) => r.test(p)).length;
  if (p.length >= 12 && /[^A-Za-z0-9]/.test(p)) score++;
  return Math.min(score, 4);
}

/** Strength bar plus a live checklist of the password rules. */
export function PasswordStrength({ password }: { password: string }) {
  const score = strength(password);
  return (
    <span className="mt-3 block">
      <span className="flex gap-1.5" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            className={`h-1.5 flex-1 rounded-full transition ${i < score ? STRENGTH[score].color : 'bg-fg/[0.08]'}`}
          />
        ))}
      </span>
      <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        {password && <span className="font-semibold text-ink-300">{STRENGTH[score].label}</span>}
        {RULES.map((r) => {
          const ok = r.test(password);
          return (
            <span key={r.label} className={`inline-flex items-center gap-1 ${ok ? 'text-pitch-300' : 'text-ink-400'}`}>
              <Check size={12} className={ok ? '' : 'opacity-30'} /> {r.label}
            </span>
          );
        })}
      </span>
    </span>
  );
}
