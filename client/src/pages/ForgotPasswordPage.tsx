import { ArrowLeft, MailCheck, Send, Terminal } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { AuthField, AuthShell, FormError } from '../components/AuthShell';
import { api } from '../lib/api';

export function ForgotPasswordPage() {
  const [params] = useSearchParams();
  const [email, setEmail] = useState(params.get('email') ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<{ emailEnabled: boolean } | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setSent(await api.forgotPassword(email.trim()));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const back = (
    <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-pitch-400 hover:text-pitch-300">
      <ArrowLeft size={15} /> Back to log in
    </Link>
  );

  if (sent) {
    return (
      <AuthShell title="Check your email" subtitle="Your reset link is on its way." footer={back}>
        <div className="space-y-5">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-pitch-500/10 text-pitch-400">
            <MailCheck size={26} />
          </div>
          <p className="leading-relaxed text-ink-300">
            If there’s an account for <strong className="text-ink-100">{email.trim()}</strong>, we’ve
            sent it a link to choose a new password. The link works once and expires in 1 hour.
          </p>
          <p className="text-sm text-ink-400">
            Nothing arrived? Check your spam folder, or{' '}
            <button className="font-semibold text-pitch-400 hover:text-pitch-300" onClick={() => setSent(null)}>
              try again
            </button>
            .
          </p>
          {!sent.emailEnabled && (
            <div className="flex gap-3 rounded-xl border border-gold-400/25 bg-gold-400/10 p-4 text-sm text-gold-400">
              <Terminal size={18} className="mt-0.5 shrink-0" />
              <p>
                Email isn’t set up on this server yet, so the reset link was printed in the
                terminal window where the app is running. Copy it into your browser.
              </p>
            </div>
          )}
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="Enter the email you signed up with and we’ll send you a link to reset it."
      footer={back}
    >
      <form onSubmit={submit} className="space-y-5" noValidate>
        <FormError message={error} />
        <AuthField
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          placeholder="you@example.com"
          autoFocus
          required
        />
        <button className="btn-primary w-full !py-3 !text-base" disabled={busy || !email.trim()}>
          <Send size={17} />
          {busy ? 'Sending…' : 'Send reset link'}
        </button>
      </form>
    </AuthShell>
  );
}
