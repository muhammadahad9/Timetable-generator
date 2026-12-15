import { useMemo, useState } from 'react';
import PageHeader from '../components/PageHeader.jsx';
import { useData } from '../context/DataContext.jsx';
import { formatDay } from '../lib/constraints.js';
import { moveExam } from '../lib/scheduler.js';
import { enrolmentCounts } from '../data/sampleData.js';
import './Timetable.css';

const DEPT_COLOURS = ['#2f5bea', '#1f9d63', '#c7820a', '#8b3fd9', '#d63c8a', '#0f8fa3', '#6b7686'];

export default function Timetable({ navigate }) {
  const { data, schedule, setSchedule, report } = useData();
  const { period } = data;
  const [selected, setSelected] = useState(null);
  const [dept, setDept] = useState('all');
  const [studentId, setStudentId] = useState('');
  const [dragging, setDragging] = useState(null);
  const [history, setHistory] = useState([]);

  const courseById = useMemo(() => Object.fromEntries(data.courses.map((c) => [c.id, c])), [data.courses]);
  const roomById = useMemo(() => Object.fromEntries(data.rooms.map((r) => [r.id, r])), [data.rooms]);
  const invById = useMemo(() => Object.fromEntries(data.invigilators.map((i) => [i.id, i])), [data.invigilators]);
  const enrolment = useMemo(() => enrolmentCounts(data), [data]);
  const departments = useMemo(() => [...new Set(data.courses.map((c) => c.department))], [data.courses]);
  const colourOf = (d) => DEPT_COLOURS[departments.indexOf(d) % DEPT_COLOURS.length];

  // Exams involved in any hard violation get a red outline.
  const conflicted = useMemo(() => {
    const m = {};
    for (const v of report.hard) for (const c of v.courses) (m[c] ||= []).push(v.message);
    return m;
  }, [report]);

  const student = data.students.find((s) => s.id.toLowerCase() === studentId.trim().toLowerCase());
  const highlight = student ? new Set(student.courses) : null;

  const cell = (day, slot) => schedule.filter((e) => e.day === day && e.slot === slot);

  const drop = (day, slot) => {
    if (!dragging) return;
    const exam = schedule.find((e) => e.courseId === dragging);
    setDragging(null);
    if (!exam || (exam.day === day && exam.slot === slot)) return;
    setHistory((h) => [...h, schedule]);
    setSchedule(moveExam(schedule, data, dragging, day, slot));
    setSelected(dragging);
  };

  const undo = () => {
    const prev = history[history.length - 1];
    if (!prev) return;
    setSchedule(prev);
    setHistory(history.slice(0, -1));
  };

  const sel = schedule.find((e) => e.courseId === selected);
  const outside = schedule.filter((e) => e.day >= period.days || e.slot >= period.slots.length);

  if (schedule.length === 0) {
    return (
      <>
        <PageHeader title="Timetable" />
        <div className="card empty">
          <p>No timetable yet.</p>
          <button className="btn primary" onClick={() => navigate('generate')}>Generate one</button>
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Timetable"
        subtitle="Drag an exam to another slot to move it; the timetable is re-checked instantly"
        actions={
          <>
            <button className="btn" onClick={undo} disabled={!history.length}>Undo move</button>
            <button className="btn primary" onClick={() => navigate('generate')}>Regenerate</button>
          </>
        }
      />

      <div className={`status-bar ${report.hard.length ? 'bad' : 'good'}`}>
        {report.hard.length
          ? `${report.hard.length} hard constraint violation${report.hard.length > 1 ? 's' : ''}: exams outlined in red need attention`
          : 'No hard constraint violations'}
        <span className="status-soft">{report.softTotal || 0} soft violations · quality {report.quality}%</span>
      </div>

      <div className="tt-toolbar">
        <label className="field inline">Department
          <select value={dept} onChange={(e) => setDept(e.target.value)}>
            <option value="all">All</option>
            {departments.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
        <label className="field inline">Highlight student
          <input placeholder="e.g. S001" value={studentId} onChange={(e) => setStudentId(e.target.value)} />
        </label>
        {studentId && !student && <span className="muted">No student with that ID</span>}
        {student && <span className="muted">{student.name}: {student.courses.length} exams</span>}
        <div className="legend">
          {departments.map((d) => <span key={d}><i style={{ background: colourOf(d) }} />{d}</span>)}
        </div>
      </div>

      <div className="tt-layout">
        <div className="tt-scroll">
          <div className="tt-grid" style={{ gridTemplateColumns: `110px repeat(${period.days}, minmax(140px, 1fr))` }}>
            <div className="tt-corner" />
            {Array.from({ length: period.days }, (_, d) => <div key={d} className="tt-day">{formatDay(period, d)}</div>)}
            {period.slots.map((label, s) => (
              <div key={s} className="tt-row">
                <div className="tt-slot">{label}</div>
                {Array.from({ length: period.days }, (_, d) => (
                  <div
                    key={d}
                    className={`tt-cell ${dragging ? 'droppable' : ''}`}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => drop(d, s)}
                  >
                    {cell(d, s).map((e) => {
                      const c = courseById[e.courseId];
                      const dim = (dept !== 'all' && c?.department !== dept) || (highlight && !highlight.has(e.courseId));
                      return (
                        <button
                          key={e.courseId}
                          draggable
                          onDragStart={() => setDragging(e.courseId)}
                          onDragEnd={() => setDragging(null)}
                          onClick={() => setSelected(e.courseId)}
                          className={`exam ${conflicted[e.courseId] ? 'conflict' : ''} ${selected === e.courseId ? 'selected' : ''} ${dim ? 'dim' : ''}`}
                          style={{ '--dept': colourOf(c?.department) }}
                          title={c?.name}
                        >
                          <strong>{e.courseId}</strong>
                          <span>{enrolment[e.courseId] || 0} · {e.rooms.map((r) => roomById[r]?.name || r).join(', ')}</span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        <aside className="card tt-detail">
          {sel ? (
            <>
              <h2>{sel.courseId}</h2>
              <p className="muted">{courseById[sel.courseId]?.name}</p>
              <dl className="kv-list">
                <dt>When</dt><dd>{sel.day < period.days ? formatDay(period, sel.day) : 'Outside period'}, {period.slots[sel.slot] || '—'}</dd>
                <dt>Students</dt><dd>{enrolment[sel.courseId] || 0}</dd>
                <dt>Rooms</dt><dd>{sel.rooms.map((r) => `${roomById[r]?.name || r} (${roomById[r]?.capacity ?? '?'})`).join(', ')}</dd>
                <dt>Invigilators</dt><dd>{sel.invigilators.map((i) => invById[i]?.name || i).join(', ')}</dd>
              </dl>
              {conflicted[sel.courseId] ? (
                <div className="conflict-box">
                  <strong>Conflicts</strong>
                  <ul>{conflicted[sel.courseId].map((m) => <li key={m}>{m}</li>)}</ul>
                </div>
              ) : (
                <p className="badge ok">No conflicts</p>
              )}
            </>
          ) : (
            <p className="muted">Click an exam to see its rooms, invigilators and conflicts.</p>
          )}
          {outside.length > 0 && (
            <p className="conflict-box">{outside.length} exam(s) fall outside the current exam period. Regenerate to place them.</p>
          )}
        </aside>
      </div>
    </>
  );
}
