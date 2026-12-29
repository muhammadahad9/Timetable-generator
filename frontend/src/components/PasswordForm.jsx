import { useState } from 'react';
import { api } from '../lib/api.js';

export default function PasswordForm({ onDone }) {
  const [form, setForm] = useState({ current: '', next: '', repeat: '' });
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    setDone(false);
    if (form.next !== form.repeat) return setError('The new passwords do not match');
    api.changePassword(form.current, form.next).then(
      (user) => {
        setError('');
        setDone(true);
        setForm({ current: '', next: '', repeat: '' });
        onDone(user);
      },
      (err) => setError(err.message)
    );
  };

  const field = (key, label) => (
    <label className="field">{label}
      <input type="password" required value={form[key]} autoComplete={key === 'current' ? 'current-password' : 'new-password'}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  );

  return (
    <form className="password-form" onSubmit={submit}>
      {field('current', 'Current password')}
      {field('next', 'New password (at least 8 characters)')}
      {field('repeat', 'New password again')}
      {error && <p className="login-error" role="alert">{error}</p>}
      {done && <p className="badge ok">Password changed</p>}
      <button className="btn primary">Change password</button>
    </form>
  );
}
