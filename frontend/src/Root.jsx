import { useEffect, useState } from 'react';
import App from './App.jsx';
import Login from './pages/Login.jsx';
import StudentPortal from './pages/StudentPortal.jsx';
import PasswordForm from './components/PasswordForm.jsx';
import { DataProvider } from './context/DataContext.jsx';
import { api } from './lib/api.js';
import './auth.css';

/** Chooses the screen from who is signed in. The backend enforces the same rules. */
export default function Root() {
  const [user, setUser] = useState(undefined); // undefined = still checking

  useEffect(() => {
    api.me().then(setUser).catch(() => setUser(null));
    const out = () => setUser(null);
    window.addEventListener('signed-out', out);
    return () => window.removeEventListener('signed-out', out);
  }, []);

  const signIn = (u) => {
    window.location.hash = '';
    setUser(u);
  };
  const logout = () => api.logout().catch(() => {}).finally(() => signIn(null));

  if (user === undefined) return <p className="card empty boot">Loading…</p>;
  if (!user) return <Login onLogin={signIn} />;
  if (user.role === 'admin') {
    return (
      <DataProvider>
        <App user={user} onUser={setUser} onLogout={logout} />
      </DataProvider>
    );
  }
  if (user.defaultPassword) {
    return (
      <div className="login-page single">
        <div className="login-card">
          <h2>Set your own password</h2>
          <p className="muted">Welcome {user.name}. Change the default password to continue.</p>
          <PasswordForm onDone={setUser} />
          <button className="link" onClick={logout}>Log out</button>
        </div>
      </div>
    );
  }
  return <StudentPortal user={user} onUser={setUser} onLogout={logout} />;
}
