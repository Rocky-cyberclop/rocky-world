import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, setUnauthorizedHandler } from './api';
import { ApplicationDetailPage } from './pages/ApplicationDetailPage';
import { ApplicationFormPage } from './pages/ApplicationFormPage';
import { ApplicationsPage } from './pages/ApplicationsPage';
import { LoginPage } from './pages/LoginPage';
import { SettingsPage } from './pages/SettingsPage';
import { useRoute } from './router';

type Auth = 'checking' | 'out' | 'in' | 'offline';

export function App() {
  const [auth, setAuth] = useState<Auth>('checking');
  const [slow, setSlow] = useState(false);
  const route = useRoute();

  const check = useCallback(() => {
    setAuth('checking');
    setSlow(false);
    const timer = setTimeout(() => setSlow(true), 3000);
    api
      .me()
      .then(() => setAuth('in'))
      .catch((e: unknown) => setAuth(e instanceof ApiError && e.status === 401 ? 'out' : 'offline'))
      .finally(() => clearTimeout(timer));
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => setAuth('out'));
    check();
  }, [check]);

  const logout = async () => {
    await api.logout().catch(() => {});
    setAuth('out');
  };

  if (auth === 'checking')
    return (
      <div className="center-screen">
        <div className="spinner" aria-hidden />
        <p>Connecting…</p>
        {slow && <p className="muted small">The free server sleeps when nobody uses it. Waking up can take up to a minute.</p>}
      </div>
    );

  if (auth === 'offline')
    return (
      <div className="center-screen">
        <h1>Can't reach the server</h1>
        <p className="muted">The admin only works on the main address, where /api is connected to the backend.</p>
        <button className="btn primary" onClick={check}>
          Try again
        </button>
      </div>
    );

  if (auth === 'out') return <LoginPage onLoggedIn={() => setAuth('in')} />;

  switch (route.name) {
    case 'new':
      return <ApplicationFormPage />;
    case 'edit':
      return <ApplicationFormPage id={route.id} />;
    case 'detail':
      return <ApplicationDetailPage id={route.id} />;
    case 'settings':
      return <SettingsPage onLogout={logout} />;
    default:
      return <ApplicationsPage onLogout={logout} />;
  }
}
