import { useMemo, useState } from 'react';
import PageHeader from '../components/PageHeader.jsx';
import DataTable from '../components/DataTable.jsx';
import { useData } from '../context/DataContext.jsx';
import { enrolmentCounts } from '../data/sampleData.js';
import { toCSV, downloadText } from '../lib/csv.js';
import { api } from '../lib/api.js';
import './DataManager.css';

const TABS = [
  { id: 'courses', label: 'Courses' },
  { id: 'students', label: 'Students' },
  { id: 'rooms', label: 'Rooms' },
  { id: 'invigilators', label: 'Invigilators' },
];

// Form fields for adding a record to each collection.
const FORMS = {
  courses: [
    { key: 'id', label: 'Code', placeholder: 'CS401' },
    { key: 'name', label: 'Name', placeholder: 'Compiler Construction' },
    { key: 'department', label: 'Department', placeholder: 'CS' },
  ],
  rooms: [
    { key: 'id', label: 'ID', placeholder: 'R7' },
    { key: 'name', label: 'Name', placeholder: 'Room 201' },
    { key: 'capacity', label: 'Capacity', type: 'number', placeholder: '50' },
  ],
  invigilators: [
    { key: 'id', label: 'ID', placeholder: 'I9' },
    { key: 'name', label: 'Name', placeholder: 'Dr. Name' },
    { key: 'department', label: 'Department', placeholder: 'CS' },
  ],
  students: [
    { key: 'id', label: 'ID', placeholder: 'S151' },
    { key: 'name', label: 'Name', placeholder: 'Student name' },
    { key: 'courses', label: 'Courses (comma separated)', placeholder: 'CS101, MT101' },
  ],
};

export default function DataManager() {
  const { data, setCollection } = useData();
  const [tab, setTab] = useState('courses');
  const [form, setForm] = useState({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(null); // id of the record being edited
  const enrolment = useMemo(() => enrolmentCounts(data), [data]);
  const totalCapacity = data.rooms.reduce((n, r) => n + r.capacity, 0);

  const columns = {
    courses: [
      { key: 'id', label: 'Code' },
      { key: 'name', label: 'Course' },
      { key: 'department', label: 'Department' },
      { key: 'enrolled', label: 'Enrolled', sortValue: (r) => enrolment[r.id] || 0, render: (r) => enrolment[r.id] || 0 },
    ],
    students: [
      { key: 'id', label: 'ID' },
      { key: 'name', label: 'Name' },
      { key: 'courses', label: 'Courses', sortValue: (r) => r.courses.join(' '), render: (r) => (
        <div className="chips">{r.courses.map((c) => <span key={c} className="chip">{c}</span>)}</div>
      ) },
    ],
    rooms: [
      { key: 'id', label: 'ID' },
      { key: 'name', label: 'Room' },
      { key: 'capacity', label: 'Capacity', render: (r) => (
        <div className="cap">
          <span>{r.capacity}</span>
          <span className="cap-bar"><span style={{ width: `${(r.capacity / Math.max(...data.rooms.map((x) => x.capacity))) * 100}%` }} /></span>
        </div>
      ) },
    ],
    invigilators: [
      { key: 'id', label: 'ID' },
      { key: 'name', label: 'Name' },
      { key: 'department', label: 'Department' },
    ],
  }[tab];

  const cancel = () => { setEditing(null); setForm({}); setError(''); };

  const edit = (row) => {
    setEditing(row.id);
    setForm({ ...row, ...(tab === 'students' && { courses: row.courses.join(', ') }) });
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetPassword = (row) => {
    if (!window.confirm(`Reset the password of ${row.name} (${row.id}) to the default?`)) return;
    api.resetPassword(row.id).then(
      () => setNotice(`${row.id} can now log in with the default password.`),
      (e) => setNotice(e.message)
    );
  };

  const remove = (row) => {
    if (row.id === editing) cancel();
    let next = data[tab].filter((r) => r.id !== row.id);
    setCollection(tab, next);
    if (tab === 'courses') {
      // Drop the course from every student's enrolment too.
      setCollection('students', data.students.map((s) => ({ ...s, courses: s.courses.filter((c) => c !== row.id) })));
    }
  };

  const save = (e) => {
    e.preventDefault();
    const fields = FORMS[tab];
    for (const f of fields) {
      if (!String(form[f.key] ?? '').trim()) return setError(`${f.label} is required`);
    }
    const id = form.id.trim();
    if (!editing && data[tab].some((r) => r.id === id)) return setError(`ID "${id}" already exists`);
    let record = { ...form, id };
    if (tab === 'rooms') {
      record.capacity = Number(form.capacity);
      if (!(record.capacity > 0)) return setError('Capacity must be a positive number');
    }
    if (tab === 'students') {
      record.courses = form.courses.split(',').map((c) => c.trim()).filter(Boolean);
      const unknown = record.courses.filter((c) => !data.courses.some((x) => x.id === c));
      if (unknown.length) return setError(`Unknown course(s): ${unknown.join(', ')}`);
    }
    setCollection(tab, editing ? data[tab].map((r) => (r.id === editing ? record : r)) : [...data[tab], record]);
    cancel();
  };

  const exportTab = () => {
    const cols = FORMS[tab].map((f) => f.key);
    const rows = data[tab].map((r) => cols.map((c) => (Array.isArray(r[c]) ? r[c].join(' ') : r[c])));
    downloadText(`${tab}.csv`, toCSV(cols, rows));
  };

  return (
    <>
      <PageHeader
        title="Manage Data"
        subtitle={`${data.courses.length} courses · ${data.students.length} students · ${data.rooms.length} rooms (${totalCapacity} seats) · ${data.invigilators.length} invigilators`}
        actions={<button className="btn" onClick={exportTab}>Export {tab} CSV</button>}
      />

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => { setTab(t.id); cancel(); }}>
            {t.label} <span className="tab-count">{data[t.id].length}</span>
          </button>
        ))}
      </div>

      {tab === 'students' && (
        <p className="notice">
          {notice || 'Every student gets a login automatically: their ID and the default password Student@123. They can change it later if they want.'}
        </p>
      )}

      <section className="card">
        <form className="add-form" onSubmit={save}>
          {FORMS[tab].map((f) => (
            <label key={f.key} className="field">
              {f.label}
              <input
                type={f.type || 'text'}
                placeholder={f.placeholder}
                value={form[f.key] ?? ''}
                disabled={editing !== null && f.key === 'id'}
                onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
              />
            </label>
          ))}
          <button className="btn primary" type="submit">{editing ? 'Save' : 'Add'}</button>
          {editing && <button className="btn" type="button" onClick={cancel}>Cancel</button>}
        </form>
        {error && <p className="form-error">{error}</p>}
      </section>

      <section className="card">
        <DataTable
          key={tab}
          columns={columns}
          rows={data[tab]}
          actions={(row) => (
            <>
              <button className="btn small-btn" onClick={() => edit(row)}>Edit</button>{' '}
              {tab === 'students' && <><button className="btn small-btn" onClick={() => resetPassword(row)}>Reset password</button>{' '}</>}
              <button className="btn danger small-btn" onClick={() => remove(row)}>Delete</button>
            </>
          )}
        />
      </section>
    </>
  );
}
