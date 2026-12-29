import { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader.jsx';
import { api } from '../lib/api.js';

const TONE = { Open: 'warn', Resolved: 'ok', Rejected: 'danger' };

export default function Requests() {
  const [list, setList] = useState(null);
  const [replies, setReplies] = useState({});
  const [error, setError] = useState('');

  const load = () => api.requests().then(setList, (e) => setError(e.message));
  useEffect(() => { load(); }, []);

  const answer = (r, status) =>
    api.answerRequest(r.id, status, replies[r.id] ?? r.reply).then(setList, (e) => setError(e.message));

  return (
    <>
      <PageHeader title="Student Requests" subtitle="Problems reported by students" actions={<button className="btn" onClick={load}>Refresh</button>} />
      {error && <p className="notice">{error}</p>}
      {list?.length === 0 && <div className="card empty">No requests yet.</div>}
      {list?.map((r) => (
        <article key={r.id} className="card request">
          <div className="request-head">
            <strong>{r.studentName} ({r.studentId})</strong>
            <span className={`badge ${TONE[r.status]}`}>{r.status}</span>
          </div>
          <p className="muted">{r.category}{r.courseId && ` · ${r.courseId}`} · {new Date(r.createdAt).toLocaleString()}</p>
          <p>{r.message}</p>
          <input placeholder="Reply to the student" value={replies[r.id] ?? r.reply} maxLength={1000}
            onChange={(e) => setReplies({ ...replies, [r.id]: e.target.value })} />
          <div className="request-actions">
            <button className="btn primary" onClick={() => answer(r, 'Resolved')}>Mark resolved</button>
            <button className="btn danger" onClick={() => answer(r, 'Rejected')}>Reject</button>
            {r.status !== 'Open' && <button className="btn" onClick={() => answer(r, 'Open')}>Reopen</button>}
          </div>
        </article>
      ))}
    </>
  );
}
