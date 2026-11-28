import { useState, type FormEvent } from 'react';
import { api } from '../api';
import { ErrorBox, errorText } from '../components/ui';

export function LoginPage({ onLoggedIn }: { onLoggedIn: () => void }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password) return;
    setBusy(true);
    setError(null);
    try {
      await api.login(password);
      setPassword('');
      onLoggedIn();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="center-screen">
      <form className="card login" onSubmit={submit}>
        <h1>Admin</h1>
        <p className="muted">Rocky's World · private area</p>
        <label>
          Password
          <input
            type="password"
            autoComplete="current-password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <ErrorBox error={error} />
        <button className="btn primary wide" disabled={busy || !password}>
          {busy ? 'Checking…' : 'Log in'}
        </button>
        <a className="muted small" href="../">
          ← Back to the portfolio
        </a>
      </form>
    </div>
  );
}
