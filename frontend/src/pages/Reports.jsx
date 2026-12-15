import { useMemo, useState } from 'react';
import PageHeader from '../components/PageHeader.jsx';
import { useData } from '../context/DataContext.jsx';
import { formatDay } from '../lib/constraints.js';
import { enrolmentCounts } from '../data/sampleData.js';
import { exportCSV, exportExcel, exportPDF } from '../lib/export.js';
import './Reports.css';

const VIEWS = [
  { id: 'course', label: 'Course-wise' },
  { id: 'student', label: 'Student-wise' },
  { id: 'room', label: 'Room-wise' },
  { id: 'invigilator', label: 'Invigilator-wise' },
];

export default function Reports() {
  const { data, schedule } = useData();
  const { period } = data;
  const [view, setView] = useState('course');
  const [filter, setFilter] = useState('');

  const enrolment = useMemo(() => enrolmentCounts(data), [data]);
  const courseById = useMemo(() => Object.fromEntries(data.courses.map((c) => [c.id, c])), [data.courses]);
  const roomById = useMemo(() => Object.fromEntries(data.rooms.map((r) => [r.id, r])), [data.rooms]);
  const invById = useMemo(() => Object.fromEntries(data.invigilators.map((i) => [i.id, i])), [data.invigilators]);

  const sorted = useMemo(
    () => [...schedule].sort((a, b) => a.day - b.day || a.slot - b.slot || a.courseId.localeCompare(b.courseId)),
    [schedule]
  );
  const when = (e) => [formatDay(period, e.day), period.slots[e.slot] ?? '—'];
  const rooms = (e) => e.rooms.map((r) => roomById[r]?.name || r).join(', ');
  const invs = (e) => e.invigilators.map((i) => invById[i]?.name || i).join(', ');

  // Every view returns { headers, rows, groupOf? } so one table + export handles them all.
  const table = useMemo(() => {
    if (view === 'course') {
      return {
        headers: ['Date', 'Time', 'Course', 'Title', 'Students', 'Rooms', 'Invigilators'],
        rows: sorted.map((e) => [...when(e), e.courseId, courseById[e.courseId]?.name, enrolment[e.courseId] || 0, rooms(e), invs(e)]),
      };
    }
    if (view === 'student') {
      const examOf = Object.fromEntries(schedule.map((e) => [e.courseId, e]));
      const rows = [];
      for (const s of data.students) {
        s.courses
          .map((c) => examOf[c])
          .filter(Boolean)
          .sort((a, b) => a.day - b.day || a.slot - b.slot)
          .forEach((e) => rows.push([s.id, s.name, ...when(e), e.courseId, courseById[e.courseId]?.name, rooms(e)]));
      }
      return { headers: ['Student', 'Name', 'Date', 'Time', 'Course', 'Title', 'Rooms'], rows, groupCol: 0 };
    }
    if (view === 'room') {
      const rows = [];
      for (const r of data.rooms) {
        sorted.filter((e) => e.rooms.includes(r.id)).forEach((e) => rows.push([r.name, r.capacity, ...when(e), e.courseId, courseById[e.courseId]?.name]));
      }
      return { headers: ['Room', 'Capacity', 'Date', 'Time', 'Course', 'Title'], rows, groupCol: 0 };
    }
    const rows = [];
    for (const i of data.invigilators) {
      sorted.filter((e) => e.invigilators.includes(i.id)).forEach((e) => rows.push([i.name, i.department, ...when(e), e.courseId, rooms(e)]));
    }
    return { headers: ['Invigilator', 'Department', 'Date', 'Time', 'Course', 'Rooms'], rows, groupCol: 0 };
  }, [view, sorted, schedule, data, courseById, enrolment]); // eslint-disable-line react-hooks/exhaustive-deps

  const q = filter.trim().toLowerCase();
  const rows = q ? table.rows.filter((r) => r.some((c) => String(c).toLowerCase().includes(q))) : table.rows;
  const title = `${VIEWS.find((v) => v.id === view).label} exam timetable`;
  const file = `timetable-${view}`;

  return (
    <>
      <PageHeader
        title="Reports"
        subtitle="Student, course, room and invigilator timetables ready to share"
        actions={
          <>
            <button className="btn" onClick={() => exportCSV(`${file}.csv`, table.headers, rows)}>Export CSV</button>
            <button className="btn" onClick={() => exportExcel(`${file}.xls`, title, table.headers, rows)}>Export Excel</button>
            <button className="btn primary" onClick={exportPDF}>Print / PDF</button>
          </>
        }
      />

      <div className="report-bar no-print">
        <div className="segmented">
          {VIEWS.map((v) => (
            <button key={v.id} className={view === v.id ? 'active' : ''} onClick={() => { setView(v.id); setFilter(''); }}>{v.label}</button>
          ))}
        </div>
        <input
          type="search"
          placeholder={view === 'student' ? 'Filter, e.g. S001' : 'Filter rows…'}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </div>

      <section className="card report">
        <div className="report-title">
          <h2>{title}</h2>
          <span className="muted">
            {formatDay(period, 0)} – {formatDay(period, period.days - 1)} · {rows.length} rows
          </span>
        </div>
        {rows.length === 0 ? (
          <p className="muted">{schedule.length ? 'No rows match the filter.' : 'No timetable yet. Generate one first.'}</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead><tr>{table.headers.map((h) => <th key={h}>{h}</th>)}</tr></thead>
              <tbody>
                {rows.map((r, i) => {
                  const newGroup = table.groupCol !== undefined && (i === 0 || rows[i - 1][table.groupCol] !== r[table.groupCol]);
                  return (
                    <tr key={i} className={newGroup && i > 0 ? 'group-start' : ''}>
                      {r.map((c, j) => (
                        <td key={j} className={table.groupCol === j && !newGroup ? 'repeat' : ''}>{c}</td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
