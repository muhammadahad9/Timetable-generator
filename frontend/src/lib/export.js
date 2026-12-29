// Export helpers for reports: CSV, Excel (.xls via HTML table) and PDF (print).

const esc = (v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const html = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function download(filename, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportCSV(filename, headers, rows) {
  const text = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\r\n');
  download(filename, '\uFEFF' + text, 'text/csv;charset=utf-8');
}

/** Excel opens an HTML table saved as .xls and keeps the columns. */
export function exportExcel(filename, title, headers, rows) {
  const table = `<table border="1"><caption>${html(title)}</caption><thead><tr>${headers
    .map((h) => `<th>${html(h)}</th>`)
    .join('')}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c) => `<td>${html(c)}</td>`).join('')}</tr>`)
    .join('')}</tbody></table>`;
  const doc = `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body>${table}</body></html>`;
  download(filename, doc, 'application/vnd.ms-excel');
}

/** Uses the browser's print dialog ("Save as PDF"); print CSS hides the app chrome. */
export function exportPDF() {
  window.print();
}
