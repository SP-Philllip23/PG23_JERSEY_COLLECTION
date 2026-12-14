import { Lock } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { useAuth } from '../lib/auth';

export function LoginPage() {
  const { owner, login, defaultPassword } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (owner) return <Navigate to="/" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(password);
      navigate('/', { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto mt-10 max-w-sm">
      <form onSubmit={submit} className="card animate-rise p-8">
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-pitch-500/10 text-pitch-400">
          <Lock size={20} />
        </div>
        <h1 className="display text-3xl">Owner login</h1>
        <p className="mt-1 text-sm text-ink-400">Log in to add and edit jerseys.</p>
        <label className="mt-6 block">
          <span className="label">Password</span>
          <input
            type="password"
            className="field"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
            autoComplete="current-password"
            required
          />
        </label>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        {defaultPassword && (
          <p className="mt-3 rounded-lg bg-gold-400/10 p-3 text-xs text-gold-400">
            The password is still the default <code>change-me</code>. Set your own in{' '}
            <code>server/.env</code>.
          </p>
        )}
        <button className="btn-primary mt-6 w-full" disabled={busy}>
          {busy ? 'Checking…' : 'Log in'}
        </button>
      </form>
    </div>
  );
}
