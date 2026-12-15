import { useMemo, useState } from 'react';
import PageHeader from '../components/PageHeader.jsx';
import { useData } from '../context/DataContext.jsx';
import { buildConflictGraph, generate } from '../lib/scheduler.js';
import { enrolmentCounts } from '../data/sampleData.js';
import './Generate.css';

const ALGORITHMS = [
  { id: 'dsatur', label: 'DSATUR', hint: 'Colours the most constrained exam first. Usually needs fewer slots.' },
  { id: 'welsh-powell', label: 'Welsh-Powell', hint: 'Colours exams in order of degree. Simple and fast.' },
];

function Sparkline({ values }) {
  if (values.length < 2) return null;
  const w = 320;
  const h = 70;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - ((v - min) / span) * (h - 8) - 4}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="sparkline" role="img" aria-label="Fitness over iterations">
      <polyline points={pts} fill="none" stroke="var(--primary)" strokeWidth="2" />
    </svg>
  );
}

export default function Generate({ navigate }) {
  const { data, setPeriod, setSchedule, setLastRun, lastRun } = useData();
  const [algorithm, setAlgorithm] = useState('dsatur');
  const [iterations, setIterations] = useState(400);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const { period } = data;

  const graph = useMemo(() => buildConflictGraph(data), [data]);
  const enrolment = useMemo(() => enrolmentCounts(data), [data]);
  const totalSlots = period.days * period.slots.length;
  const largest = Math.max(0, ...Object.values(enrolment));
  const seats = data.rooms.reduce((n, r) => n + r.capacity, 0);
  const density = graph.nodes.length > 1 ? (2 * graph.edges) / (graph.nodes.length * (graph.nodes.length - 1)) : 0;

  const checks = [
    { ok: data.courses.length > 0, text: `${data.courses.length} courses loaded` },
    { ok: data.students.length > 0, text: `${data.students.length} students enrolled` },
    { ok: largest <= seats, text: `Largest exam (${largest}) fits in total seating (${seats})` },
    { ok: data.invigilators.length > 0, text: `${data.invigilators.length} invigilators available` },
    { ok: totalSlots >= 1, text: `${totalSlots} slots in the exam period` },
  ];
  const ready = checks.every((c) => c.ok);

  const run = () => {
    setRunning(true);
    setError('');
    // Let the spinner paint before the (synchronous) solver runs.
    setTimeout(() => {
      try {
        const out = generate(data, { algorithm, iterations: Number(iterations) });
        setSchedule(out.schedule);
        setLastRun({ ms: out.stats.ms, algorithm, at: new Date().toISOString(), stats: out.stats });
        setResult(out.stats);
      } catch (e) {
        setError(e.message);
      } finally {
        setRunning(false);
      }
    }, 30);
  };

  const updateSlot = (i, value) => {
    const slots = period.slots.map((s, j) => (j === i ? value : s));
    setPeriod({ ...period, slots });
  };

  const stats = result || lastRun?.stats;

  return (
    <>
      <PageHeader
        title="Generate Timetable"
        subtitle="Build a clash-free schedule from the current data"
        actions={<button className="btn primary" onClick={run} disabled={!ready || running}>{running ? 'Generating…' : 'Generate timetable'}</button>}
      />

      <div className="gen-layout">
        <section className="card">
          <h2>Exam period</h2>
          <div className="form-grid">
            <label className="field">Start date
              <input type="date" value={period.startDate} onChange={(e) => setPeriod({ ...period, startDate: e.target.value })} />
            </label>
            <label className="field">Number of days
              <input type="number" min="1" max="30" value={period.days} onChange={(e) => setPeriod({ ...period, days: Math.max(1, Number(e.target.value) || 1) })} />
            </label>
          </div>
          <div className="slots">
            <span className="field-label">Daily slots</span>
            {period.slots.map((s, i) => (
              <div key={i} className="slot-row">
                <input value={s} onChange={(e) => updateSlot(i, e.target.value)} />
                <button className="btn" disabled={period.slots.length <= 1} onClick={() => setPeriod({ ...period, slots: period.slots.filter((_, j) => j !== i) })}>Remove</button>
              </div>
            ))}
            <button className="btn" onClick={() => setPeriod({ ...period, slots: [...period.slots, '18:00 - 20:00'] })}>Add slot</button>
          </div>

          <h2 className="section-gap">Algorithm</h2>
          <div className="algo-options">
            {ALGORITHMS.map((a) => (
              <label key={a.id} className={`algo ${algorithm === a.id ? 'active' : ''}`}>
                <input type="radio" name="algo" checked={algorithm === a.id} onChange={() => setAlgorithm(a.id)} />
                <div>
                  <strong>{a.label}</strong>
                  <p className="muted">{a.hint}</p>
                </div>
              </label>
            ))}
          </div>
          <label className="field section-gap">Optimisation iterations: {iterations}
            <input type="range" min="0" max="1500" step="50" value={iterations} onChange={(e) => setIterations(e.target.value)} />
          </label>
        </section>

        <aside>
          <section className="card">
            <h2>Readiness</h2>
            <ul className="checks">
              {checks.map((c) => (
                <li key={c.text} className={c.ok ? 'ok' : 'bad'}>{c.ok ? '✓' : '✕'} {c.text}</li>
              ))}
            </ul>
          </section>
          <section className="card">
            <h2>Conflict graph</h2>
            <dl className="kv">
              <dt>Exams (nodes)</dt><dd>{graph.nodes.length}</dd>
              <dt>Conflicts (edges)</dt><dd>{graph.edges}</dd>
              <dt>Density</dt><dd>{(density * 100).toFixed(0)}%</dd>
              <dt>Max degree</dt><dd>{Math.max(0, ...[...graph.adj.values()].map((m) => m.size))}</dd>
            </dl>
          </section>
        </aside>
      </div>

      {error && <div className="card gen-error">{error}</div>}

      {stats && (
        <section className="card result">
          <div className="result-head">
            <h2>Last run</h2>
            <button className="btn primary" onClick={() => navigate('timetable')}>Open timetable →</button>
          </div>
          <div className="result-grid">
            <div><span className="big">{stats.ms.toFixed(0)} ms</span><span className="muted">generation time</span></div>
            <div><span className="big">{stats.slotsUsed}/{totalSlots}</span><span className="muted">slots used</span></div>
            <div><span className="big">{stats.initialSoft} → {stats.finalSoft}</span><span className="muted">soft violations</span></div>
            <div><span className="big">{stats.algorithm === 'dsatur' ? 'DSATUR' : 'Welsh-Powell'}</span><span className="muted">{stats.iterations} iterations</span></div>
          </div>
          <p className="muted small-text">Fitness during optimisation</p>
          <Sparkline values={stats.history} />
        </section>
      )}
    </>
  );
}
