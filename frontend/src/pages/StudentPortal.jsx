import { useEffect, useState } from 'react';
import PasswordForm from '../components/PasswordForm.jsx';
import { api } from '../lib/api.js';

const TABS = [['timetable', 'My Timetable'], ['requests', 'My Requests'], ['password', 'Change Password']];
const CATEGORIES = ['Exam clash', 'Too many exams', 'Date or time', 'Room', 'Wrong course', 'Other'];
const TONE = { Open: 'warn', Resolved: 'ok', Rejected: 'danger' };
const day = (iso, options) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', options);

export default function StudentPortal({ user, onUser, onLogout }) {
  const [tab, setTab] = useState('timetable');
  const [table, setTable] = useState(null);
  const [requests, setRequests] = useState([]);
  const [form, setForm] = useState({ category: CATEGORIES[0], courseId: '', message: '' });
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setNotice('');
    // Reload on every tab switch so the admin's latest changes show up.
    api.myTimetable().then(setTable, (e) => setNotice(e.message));
    api.myRequests().then(setRequests, (e) => setNotice(e.message));
  }, [tab]);

  const exams = table?.exams ?? [];
  const today = new Date().toLocaleDateString('en-CA');
  const next = exams.find((e) => e.date && e.date >= today);

  const send = (e) => {
    e.preventDefault();
    api.sendRequest(form).then(
      (list) => {
        setRequests(list);
        setForm({ ...form, message: '' });
        setNotice('Your request has been sent to the admin.');
      },
      (err) => setNotice(err.message)
    );
  };

  return (
    <div className="portal">
      <header className="portal-top no-print">
        <span className="brand-mark">ET</span>
        <nav>
          {TABS.map(([id, label]) => (
            <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}>{label}</button>
          ))}
        </nav>
        <button className="btn" onClick={onLogout}>Log out</button>
      </header>

      <main className="portal-body">
        <section className="hero">
          <div>
            <h2>{user.name}</h2>
            <p>Student ID {user.id} · {exams.length} exams</p>
          </div>
          {next && (
            <div className="next-exam">
              <small>Next exam</small>
              <strong>{next.name}</strong>
              <span>{day(next.date, { weekday: 'long', day: 'numeric', month: 'long' })} · {next.time}</span>
              <span>{next.rooms.join(', ')}</span>
            </div>
          )}
        </section>

        {notice && <p className="notice no-print">{notice}</p>}

        {user.defaultPassword && tab !== 'password' && (
          <p className="notice no-print">
            You are using the default password. Changing it is optional.
            <button className="btn" onClick={() => setTab('password')}>Change password</button>
          </p>
        )}

        {tab === 'timetable' && (
          <section className="card">
            <div className="card-head">
              <h2>My exam timetable<span className="print-only">: {user.name} ({user.id})</span></h2>
              <button className="btn no-print" onClick={() => window.print()}>Print / PDF</button>
            </div>
            <div className="table-scroll">
              <table>
                <thead><tr><th>Date</th><th>Time</th><th>Course</th><th>Room</th></tr></thead>
                <tbody>
                  {exams.map((e) => (
                    <tr key={e.courseId}>
                      <td>{e.date ? day(e.date, { weekday: 'short', day: 'numeric', month: 'short' }) : 'Not announced'}</td>
                      <td>{e.time ?? '—'}</td>
                      <td><strong>{e.courseId}</strong> {e.name}</td>
                      <td>{e.rooms.join(', ') || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'requests' && (
          <>
            <form className="card password-form" onSubmit={send}>
              <h2>Report a problem</h2>
              <label className="field">Type of problem
                <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
              <label className="field">Course (optional)
                <select value={form.courseId} onChange={(e) => setForm({ ...form, courseId: e.target.value })}>
                  <option value="">Not about one course</option>
                  {exams.map((e) => <option key={e.courseId} value={e.courseId}>{e.courseId} {e.name}</option>)}
                </select>
              </label>
              <label className="field">Explain your problem
                <textarea rows="4" required minLength={5} maxLength={1000} value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })} />
              </label>
              <button className="btn primary">Send to admin</button>
            </form>
            {requests.map((r) => (
              <article key={r.id} className="card request">
                <div className="request-head">
                  <strong>{r.category}{r.courseId && ` · ${r.courseId}`}</strong>
                  <span className={`badge ${TONE[r.status]}`}>{r.status}</span>
                </div>
                <p>{r.message}</p>
                {r.reply && <p className="reply"><strong>Admin:</strong> {r.reply}</p>}
              </article>
            ))}
          </>
        )}

        {tab === 'password' && <div className="card narrow"><PasswordForm onDone={onUser} /></div>}
      </main>
    </div>
  );
}
