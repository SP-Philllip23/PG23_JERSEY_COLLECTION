import { LinkIcon, MailCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { AuthShell } from '../components/AuthShell';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';

export function ConfirmEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { user, refresh } = useAuth();
  const [result, setResult] = useState<{ email: string } | { error: string } | null>(null);
  const started = useRef(false);

  useEffect(() => {
    // The link works only once, so make sure it is sent only once (React may run effects twice).
    if (started.current) return;
    started.current = true;
    if (!token) {
      setResult({ error: 'This link is missing its code. Open the link from the email again.' });
      return;
    }
    api
      .confirmEmail(token)
      .then((r) => {
        setResult(r);
        refresh().catch(() => undefined);
      })
      .catch((err: Error) => setResult({ error: err.message }));
  }, [token, refresh]);

  const footer = (
    <Link to={user ? '/profile' : '/login'} className="font-semibold text-pitch-400 hover:text-pitch-300">
      {user ? 'Back to your profile' : 'Go to log in'}
    </Link>
  );

  if (!result) {
    return (
      <AuthShell title="Confirming your email" subtitle="Just a moment…" footer={footer}>
        <div className="h-32 animate-pulse rounded-xl bg-fg/[0.04]" />
      </AuthShell>
    );
  }

  if ('error' in result) {
    return (
      <AuthShell title="Couldn’t confirm" subtitle="Your email address hasn’t changed." footer={footer}>
        <div className="space-y-5">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gold-400/10 text-gold-400">
            <LinkIcon size={24} />
          </div>
          <p className="leading-relaxed text-ink-300">{result.error}</p>
          <p className="text-sm text-ink-400">
            Confirmation links expire after 1 hour and work only once. You can ask for a new one on
            your profile page.
          </p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Email confirmed" subtitle="Your account now uses your new address." footer={footer}>
      <div className="space-y-5">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-pitch-500/10 text-pitch-400">
          <MailCheck size={26} />
        </div>
        <p className="leading-relaxed text-ink-300">
          From now on, log in with <strong className="text-ink-100">{result.email}</strong>.
        </p>
        <Link to={user ? '/profile' : '/login'} className="btn-primary w-full !py-3">
          {user ? 'Back to your profile' : 'Log in'}
        </Link>
      </div>
    </AuthShell>
  );
}
