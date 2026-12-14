import { ArrowLeft, KeyRound, LinkIcon } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import {
  AuthShell,
  FormError,
  PasswordField,
  PasswordStrength,
  passwordOk,
} from '../components/AuthShell';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { resetPassword } = useAuth();
  const navigate = useNavigate();
  const [valid, setValid] = useState<boolean | null>(null);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!token) {
      setValid(false);
      return;
    }
    api
      .checkResetToken(token)
      .then((r) => setValid(r.valid))
      .catch(() => setValid(false));
  }, [token]);

  const back = (
    <Link to="/login" className="inline-flex items-center gap-1.5 font-semibold text-pitch-400 hover:text-pitch-300">
      <ArrowLeft size={15} /> Back to log in
    </Link>
  );

  if (valid === null) {
    return (
      <AuthShell title="Reset your password" subtitle="Checking your link…" footer={back}>
        <div className="h-40 animate-pulse rounded-xl bg-fg/[0.04]" />
      </AuthShell>
    );
  }

  if (!valid) {
    return (
      <AuthShell title="Link expired" subtitle="This reset link can’t be used any more." footer={back}>
        <div className="space-y-5">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gold-400/10 text-gold-400">
            <LinkIcon size={24} />
          </div>
          <p className="leading-relaxed text-ink-300">
            Reset links expire after 1 hour and work only once. Ask for a new one and use the
            newest link you receive.
          </p>
          <Link to="/forgot-password" className="btn-primary w-full !py-3">
            Send a new link
          </Link>
        </div>
      </AuthShell>
    );
  }

  const errors = {
    password: !passwordOk(password) ? 'Your password needs to meet the rules below.' : null,
    confirm: confirm !== password ? 'The passwords don’t match.' : null,
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (errors.password || errors.confirm) return;
    setBusy(true);
    setError(null);
    try {
      await resetPassword(token, password);
      navigate('/collection', { replace: true });
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Pick something you haven’t used here before. You’ll be logged in straight after."
      footer={back}
    >
      <form onSubmit={submit} className="space-y-5" noValidate>
        <FormError message={error} />
        <PasswordField
          label="New password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          placeholder="Create a password"
          autoFocus
          error={touched ? errors.password : null}
          extra={<PasswordStrength password={password} />}
        />
        <PasswordField
          label="Confirm new password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
          placeholder="Type it again"
          error={touched || (confirm && confirm.length >= password.length) ? errors.confirm : null}
        />
        <button className="btn-primary w-full !py-3 !text-base" disabled={busy}>
          <KeyRound size={18} />
          {busy ? 'Saving…' : 'Save new password'}
        </button>
      </form>
    </AuthShell>
  );
}
