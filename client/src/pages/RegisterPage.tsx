import { UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import {
  AuthField,
  AuthShell,
  FormError,
  nextPath,
  PasswordField,
  PasswordStrength,
  passwordOk,
} from '../components/AuthShell';
import { useAuth } from '../lib/auth';

export function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const next = nextPath(params);

  if (user && !busy) return <Navigate to={next} replace />;

  const rulesMet = passwordOk(password);
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const errors = {
    name: !name.trim() ? 'Enter your name.' : null,
    email: !emailOk ? 'Enter a valid email address.' : null,
    password: !rulesMet ? 'Your password needs to meet the rules below.' : null,
    confirm: confirm !== password ? 'The passwords don’t match.' : null,
  };
  const valid = !Object.values(errors).some(Boolean);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      await register(name.trim(), email.trim(), password);
      navigate(next, { replace: true });
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle="Start your own football jersey collection. It’s free."
      footer={
        <>
          Already have an account?{' '}
          <Link to={`/login${params.size ? `?${params}` : ''}`} className="font-semibold text-pitch-400 hover:text-pitch-300">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-5" noValidate>
        <FormError message={error} />
        <AuthField
          label="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          placeholder="Your name"
          maxLength={60}
          autoFocus
          error={touched ? errors.name : null}
        />
        <AuthField
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          placeholder="you@example.com"
          error={touched ? errors.email : null}
        />
        <PasswordField
          label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
          placeholder="Create a password"
          error={touched ? errors.password : null}
          extra={<PasswordStrength password={password} />}
        />
        <PasswordField
          label="Confirm password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
          placeholder="Type it again"
          error={touched || (confirm && confirm.length >= password.length) ? errors.confirm : null}
        />
        <button className="btn-primary w-full !py-3 !text-base" disabled={busy}>
          <UserPlus size={18} />
          {busy ? 'Creating your account…' : 'Create account'}
        </button>
      </form>
    </AuthShell>
  );
}
