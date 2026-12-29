// Small CSV parser + validators for the data import screen.
// Handles quoted fields, commas inside quotes and CRLF line endings.

export function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === ',') { row.push(field.trim()); field = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field.trim()); field = '';
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field.trim());
  if (row.some((c) => c !== '')) rows.push(row);
  if (rows.length === 0) return { headers: [], records: [] };
  const headers = rows[0].map((h) => h.toLowerCase());
  const records = rows.slice(1).map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ''])));
  return { headers, records };
}

/** What each dataset needs. `build` turns CSV records into app objects. */
export const DATASETS = {
  courses: {
    label: 'Courses',
    columns: ['id', 'name', 'department'],
    example: 'id,name,department\nCS101,Programming Fundamentals,CS\nMT101,Calculus I,Math',
    build: (records) => records.map((r) => ({ id: r.id, name: r.name, department: r.department })),
  },
  rooms: {
    label: 'Rooms',
    columns: ['id', 'name', 'capacity'],
    example: 'id,name,capacity\nR1,Main Hall,120\nR2,Lab A,40',
    validateRow: (r) => (Number.isFinite(+r.capacity) && +r.capacity > 0 ? null : 'capacity must be a positive number'),
    build: (records) => records.map((r) => ({ id: r.id, name: r.name, capacity: Number(r.capacity) })),
  },
  invigilators: {
    label: 'Invigilators',
    columns: ['id', 'name', 'department'],
    example: 'id,name,department\nI1,Dr. Ayesha Khan,CS\nI2,Mr. Bilal Ahmed,CS',
    build: (records) => records.map((r) => ({ id: r.id, name: r.name, department: r.department })),
  },
  students: {
    label: 'Enrolments',
    columns: ['student_id', 'student_name', 'course_id'],
    example: 'student_id,student_name,course_id\nS001,Ali Hassan,CS101\nS001,Ali Hassan,MT101',
    build: (records) => {
      const byId = new Map();
      for (const r of records) {
        const s = byId.get(r.student_id) || { id: r.student_id, name: r.student_name, courses: [] };
        if (!s.courses.includes(r.course_id)) s.courses.push(r.course_id);
        byId.set(r.student_id, s);
      }
      return [...byId.values()];
    },
  },
};

/** Returns { errors: string[], items } for a parsed file. */
export function validate(kind, parsed, data) {
  const spec = DATASETS[kind];
  const errors = [];
  const missing = spec.columns.filter((c) => !parsed.headers.includes(c));
  if (missing.length) {
    return { errors: [`Missing column(s): ${missing.join(', ')}`], items: [] };
  }
  const idCol = spec.columns[0];
  const seen = new Set();
  parsed.records.forEach((r, i) => {
    const line = i + 2;
    for (const c of spec.columns) if (!r[c]) errors.push(`Line ${line}: "${c}" is empty`);
    const rowErr = spec.validateRow?.(r);
    if (rowErr) errors.push(`Line ${line}: ${rowErr}`);
    if (kind !== 'students') {
      if (seen.has(r[idCol])) errors.push(`Line ${line}: duplicate id "${r[idCol]}"`);
      seen.add(r[idCol]);
    } else if (data && !data.courses.some((c) => c.id === r.course_id)) {
      errors.push(`Line ${line}: unknown course "${r.course_id}"`);
    }
  });
  return { errors, items: errors.length ? [] : spec.build(parsed.records) };
}

export function toCSV(headers, rows) {
  const esc = (v) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [headers.join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
}

export function downloadText(filename, text, type = 'text/csv') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
