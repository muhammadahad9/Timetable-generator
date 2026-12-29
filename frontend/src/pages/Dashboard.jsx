import { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import PageHeader from '../components/PageHeader.jsx';
import StatCard, { ScoreRing, BarList } from '../components/StatCard.jsx';
import { useData } from '../context/DataContext.jsx';
import { formatDay } from '../lib/constraints.js';
import { enrolmentCounts } from '../data/sampleData.js';
import './Dashboard.css';

export default function Dashboard({ navigate }) {
  const { data, schedule, report, lastRun } = useData();
  const { period } = data;
  const [openRequests, setOpenRequests] = useState(0);
  useEffect(() => {
    api.requests().then((list) => setOpenRequests(list.filter((r) => r.status === 'Open').length)).catch(() => {});
  }, []);
  const enrolment = useMemo(() => enrolmentCounts(data), [data]);

  const perDay = useMemo(() => {
    const counts = Array.from({ length: period.days }, () => 0);
    for (const e of schedule) if (e.day < period.days) counts[e.day]++;
    return counts.map((n, d) => ({ label: formatDay(period, d), value: n }));
  }, [schedule, period]);

  // Seats used / seats offered across every slot a room is booked.
  const roomUse = useMemo(() => {
    const seats = {};
    const booked = {};
    for (const e of schedule) {
      let left = enrolment[e.courseId] || 0;
      for (const id of e.rooms) {
        const cap = data.rooms.find((r) => r.id === id)?.capacity || 0;
        const used = Math.min(cap, Math.max(0, left));
        left -= cap;
        seats[id] = (seats[id] || 0) + used;
        booked[id] = (booked[id] || 0) + cap;
      }
    }
    return data.rooms.map((r) => ({
      label: r.name,
      value: booked[r.id] ? Math.round((seats[r.id] / booked[r.id]) * 100) : 0,
      sub: `${schedule.filter((e) => e.rooms.includes(r.id)).length} exams`,
    }));
  }, [schedule, data.rooms, enrolment]);

  const duties = useMemo(() => {
    const n = {};
    for (const e of schedule) for (const i of e.invigilators) n[i] = (n[i] || 0) + 1;
    return data.invigilators.map((i) => ({ label: i.name, value: n[i.id] || 0 })).sort((a, b) => b.value - a.value);
  }, [schedule, data.invigilators]);

  const totalSlots = period.days * period.slots.length;
  const slotsUsed = new Set(schedule.map((e) => `${e.day}-${e.slot}`)).size;

  return (
    <>
      <section className="hero">
        <div>
          <h2>Welcome, Admin</h2>
          <p>
            {data.students.length} students · {data.courses.length} courses ·{' '}
            {openRequests ? `${openRequests} student request${openRequests > 1 ? 's' : ''} waiting` : 'no open student requests'}
          </p>
        </div>
        <div className="hero-actions">
          <button onClick={() => navigate('data')}>Manage data</button>
          <button onClick={() => navigate('timetable')}>Timetable</button>
          <button onClick={() => navigate('requests')}>
            Requests{openRequests > 0 && <span className="hero-count">{openRequests}</span>}
          </button>
        </div>
      </section>

      <PageHeader
        title="Dashboard"
        subtitle={lastRun ? `Last generated ${new Date(lastRun.at).toLocaleString()} with ${lastRun.algorithm === 'dsatur' ? 'DSATUR' : 'Welsh-Powell'}` : 'Showing the sample timetable. Generate one to see real results.'}
        actions={<button className="btn primary" onClick={() => navigate('generate')}>Generate timetable</button>}
      />

      <div className="dash-stats">
        <StatCard label="Quality score" value={`${report.quality}%`} hint="100 = no soft violations">
          <ScoreRing value={report.quality} />
        </StatCard>
        <StatCard
          label="Hard violations"
          value={report.hard.length}
          tone={report.hard.length ? 'danger' : 'ok'}
          hint={report.hard.length ? 'Timetable is not valid' : 'Clash-free'}
        />
        <StatCard label="Soft violations" value={report.softTotal || 0} tone={report.softTotal ? 'warn' : 'ok'} hint="Back-to-back, overloaded days, duty balance" />
        <StatCard label="Generation time" value={lastRun ? `${lastRun.ms.toFixed(0)} ms` : '—'} hint={lastRun ? `${lastRun.stats?.iterations ?? 0} optimisation iterations` : 'Not generated yet'} />
      </div>

      <div className="dash-summary card">
        {[
          ['Courses', data.courses.length],
          ['Students', data.students.length],
          ['Rooms', data.rooms.length],
          ['Invigilators', data.invigilators.length],
          ['Exams scheduled', schedule.length],
          ['Slots used', `${slotsUsed} / ${totalSlots}`],
          ['Fitness', report.fitness ? report.fitness.toExponential(2) : '—'],
        ].map(([k, v]) => (
          <div key={k}><span className="muted">{k}</span><strong>{v}</strong></div>
        ))}
      </div>

      <div className="dash-grid">
        <section className="card">
          <div className="card-head">
            <h2>Violations</h2>
            <button className="btn" onClick={() => navigate('timetable')}>Open timetable</button>
          </div>
          {report.hard.length === 0 && report.soft.length === 0 && <p className="badge ok">No violations</p>}
          <ul className="violations">
            {report.hard.map((v, i) => (
              <li key={`h${i}`}><span className="badge danger">Hard</span><span><strong>{v.type}</strong> · {v.message}</span></li>
            ))}
            {report.soft.map((v, i) => (
              <li key={`s${i}`}><span className="badge warn">Soft</span><span><strong>{v.type}</strong> · {v.message}</span></li>
            ))}
          </ul>
        </section>

        <section className="card">
          <h2>Exams per day</h2>
          <div className="day-chart">
            {perDay.map((d) => (
              <div key={d.label} className="day-col">
                <span className="day-val">{d.value}</span>
                <span className="day-bar" style={{ height: `${(d.value / Math.max(1, period.slots.length)) * 75}%` }} />
                <span className="day-label">{d.label}</span>
              </div>
            ))}
          </div>
          <p className="muted small-note">Maximum {period.slots.length} slots per day</p>
        </section>

        <section className="card">
          <h2>Room utilisation</h2>
          <p className="muted small-note">Seats filled when the room is booked</p>
          <BarList items={roomUse} max={100} tone="ok" format={(v) => `${v}%`} />
        </section>

        <section className="card">
          <h2>Invigilation load</h2>
          <p className="muted small-note">Duties per invigilator</p>
          <BarList items={duties} tone="warn" />
        </section>
      </div>
    </>
  );
}
