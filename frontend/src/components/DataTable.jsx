import { useMemo, useState } from 'react';
import './DataTable.css';

/**
 * Searchable, sortable, paginated table.
 * columns: [{ key, label, render?(row), sortValue?(row) }]
 */
export default function DataTable({ columns, rows, pageSize = 10, actions, emptyText = 'No records' }) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState({ key: columns[0]?.key, dir: 1 });
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? rows.filter((r) => columns.some((c) => String(c.sortValue ? c.sortValue(r) : r[c.key] ?? '').toLowerCase().includes(q)))
      : rows;
    const col = columns.find((c) => c.key === sort.key);
    const val = (r) => (col?.sortValue ? col.sortValue(r) : r[sort.key]);
    return [...list].sort((a, b) => {
      const x = val(a);
      const y = val(b);
      if (typeof x === 'number' && typeof y === 'number') return (x - y) * sort.dir;
      return String(x).localeCompare(String(y), undefined, { numeric: true }) * sort.dir;
    });
  }, [rows, columns, query, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const current = Math.min(page, pages - 1);
  const visible = filtered.slice(current * pageSize, current * pageSize + pageSize);

  const toggleSort = (key) =>
    setSort((s) => (s.key === key ? { key, dir: -s.dir } : { key, dir: 1 }));

  return (
    <div className="data-table">
      <div className="data-table-bar">
        <input
          type="search"
          placeholder="Search…"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setPage(0); }}
        />
        <span className="muted">{filtered.length} of {rows.length}</span>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} onClick={() => toggleSort(c.key)} className="sortable">
                  {c.label}
                  {sort.key === c.key && <span aria-hidden>{sort.dir > 0 ? ' ▲' : ' ▼'}</span>}
                </th>
              ))}
              {actions && <th />}
            </tr>
          </thead>
          <tbody>
            {visible.map((r, i) => (
              <tr key={r.id ?? i}>
                {columns.map((c) => <td key={c.key}>{c.render ? c.render(r) : r[c.key]}</td>)}
                {actions && <td className="row-actions">{actions(r)}</td>}
              </tr>
            ))}
            {visible.length === 0 && (
              <tr><td colSpan={columns.length + (actions ? 1 : 0)} className="muted center">{emptyText}</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="pager">
          <button className="btn" disabled={current === 0} onClick={() => setPage(current - 1)}>Previous</button>
          <span className="muted">Page {current + 1} of {pages}</span>
          <button className="btn" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}
