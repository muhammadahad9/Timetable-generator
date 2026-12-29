import { useRef, useState } from 'react';
import PageHeader from '../components/PageHeader.jsx';
import { useData } from '../context/DataContext.jsx';
import { DATASETS, parseCSV, validate, downloadText } from '../lib/csv.js';
import './DataImport.css';

const KINDS = Object.keys(DATASETS);

export default function DataImport({ navigate }) {
  const { data, setCollection, resetData } = useData();
  const [kind, setKind] = useState('courses');
  const [file, setFile] = useState(null); // { name, parsed, errors, items }
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState(null);
  const inputRef = useRef(null);
  const spec = DATASETS[kind];

  const readFile = (f) => {
    if (!f) return;
    if (!/\.csv$/i.test(f.name)) {
      setFile({ name: f.name, parsed: null, errors: ['Only .csv files are supported for now'], items: [] });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseCSV(String(reader.result));
      const { errors, items } = validate(kind, parsed, data);
      setFile({ name: f.name, parsed, errors, items });
      setMessage(null);
    };
    reader.readAsText(f);
  };

  const switchKind = (k) => {
    setKind(k);
    setFile(null);
    setMessage(null);
  };

  const confirmImport = () => {
    setCollection(kind, file.items);
    setMessage(`Imported ${file.items.length} ${spec.label.toLowerCase()} records.`);
    setFile(null);
  };

  return (
    <>
      <PageHeader
        title="Data Import"
        subtitle="Upload courses, enrolments, rooms and invigilators as CSV files"
        actions={<button className="btn" onClick={resetData}>Restore sample data</button>}
      />

      <div className="import-summary">
        {KINDS.map((k) => (
          <button key={k} className={`summary-tile ${kind === k ? 'active' : ''}`} onClick={() => switchKind(k)}>
            <span className="summary-count">{data[k].length}</span>
            <span>{DATASETS[k].label}</span>
          </button>
        ))}
      </div>

      <div className="import-layout">
        <section className="card">
          <h2>Upload {spec.label}</h2>
          <div
            className={`dropzone ${dragging ? 'dragging' : ''}`}
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); readFile(e.dataTransfer.files[0]); }}
          >
            <div className="drop-icon">⇪</div>
            <p><strong>Drop a CSV file here</strong> or click to browse</p>
            <p className="muted small">Required columns: {spec.columns.join(', ')}</p>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,text/csv"
              hidden
              onChange={(e) => { readFile(e.target.files[0]); e.target.value = ''; }}
            />
          </div>

          {message && <div className="alert ok">{message} <button className="link" onClick={() => navigate('data')}>View data →</button></div>}

          {file && (
            <div className="preview">
              <div className="preview-head">
                <strong>{file.name}</strong>
                {file.errors.length ? (
                  <span className="badge danger">{file.errors.length} problem{file.errors.length > 1 ? 's' : ''}</span>
                ) : (
                  <span className="badge ok">{file.parsed.records.length} rows valid</span>
                )}
              </div>

              {file.errors.length > 0 && (
                <ul className="error-list">
                  {file.errors.slice(0, 8).map((e) => <li key={e}>{e}</li>)}
                  {file.errors.length > 8 && <li>…and {file.errors.length - 8} more</li>}
                </ul>
              )}

              {file.parsed && file.parsed.records.length > 0 && (
                <div className="table-scroll">
                  <table>
                    <thead><tr>{file.parsed.headers.map((h) => <th key={h}>{h}</th>)}</tr></thead>
                    <tbody>
                      {file.parsed.records.slice(0, 6).map((r, i) => (
                        <tr key={i}>{file.parsed.headers.map((h) => <td key={h}>{r[h]}</td>)}</tr>
                      ))}
                    </tbody>
                  </table>
                  {file.parsed.records.length > 6 && <p className="muted small">Showing 6 of {file.parsed.records.length} rows</p>}
                </div>
              )}

              <div className="preview-actions">
                <button className="btn" onClick={() => setFile(null)}>Cancel</button>
                <button className="btn primary" disabled={file.errors.length > 0} onClick={confirmImport}>
                  Replace {data[kind].length} existing with {file.items.length}
                </button>
              </div>
            </div>
          )}
        </section>

        <aside className="card template">
          <h2>File format</h2>
          <p className="muted small">First row must be the header. One record per line.</p>
          <pre>{spec.example}</pre>
          <button
            className="btn"
            onClick={() => downloadText(`${kind}-template.csv`, spec.example + '\n')}
          >
            Download template
          </button>
          {kind === 'students' && (
            <p className="muted small">Import courses first: every course_id must exist.</p>
          )}
        </aside>
      </div>
    </>
  );
}
