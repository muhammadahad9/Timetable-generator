import { useState } from 'react';
import { api } from '../lib/api.js';

export default function Login({ onLogin }) {
  const [role, setRole] = useState('student');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    api.login(username, password)
      .then(onLogin)
      .catch((err) => { setError(err.message); setBusy(false); });
  };

  const choose = (r) => {
    setRole(r);
    setUsername(r === 'admin' ? 'admin' : '');
    setPassword('');
    setError('');
  };

  return (
    <div className="login-page">
      <section className="login-art">
        <span className="brand-mark">ET</span>
        <h1>Exam Timetable Generator</h1>
        <p>Clash-free exam schedules, with every student seeing their own dates, times and rooms.</p>
        <ul>
          <li>Automatic room and teacher allotment</li>
          <li>Personal timetable for every student</li>
          <li>Report a problem straight to the admin</li>
        </ul>
      </section>

      <section className="login-side">
        <form className="login-card" onSubmit={submit}>
          <h2>Sign in</h2>
          <div className="role-switch">
            <button type="button" className={role === 'student' ? 'active' : ''} onClick={() => choose('student')}>Student</button>
            <button type="button" className={role === 'admin' ? 'active' : ''} onClick={() => choose('admin')}>Admin</button>
          </div>
          <label className="field">{role === 'student' ? 'Student ID' : 'Username'}
            <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder={role === 'student' ? 'S001' : 'admin'} autoComplete="username" required />
          </label>
          <label className="field">Password
            <span className="password-row">
              <input type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
              <button type="button" className="btn" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
            </span>
          </label>
          {error && <p className="login-error" role="alert">{error}</p>}
          <button className="btn primary wide" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <p className="muted small-text">Forgot your password? Ask the admin to reset it.</p>
        </form>
      </section>
    </div>
  );
}
