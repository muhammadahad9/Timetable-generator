export const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: '▦' },
  { id: 'import', label: 'Data Import', icon: '⇪' },
  { id: 'data', label: 'Manage Data', icon: '☰' },
  { id: 'generate', label: 'Generate', icon: '⚙' },
  { id: 'timetable', label: 'Timetable', icon: '▤' },
  { id: 'reports', label: 'Reports', icon: '⎙' },
];

export default function Sidebar({ current, onNavigate }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand-mark">ET</span>
        <div>
          <strong>Exam Timetable</strong>
          <small>Generator</small>
        </div>
      </div>
      <nav>
        {NAV.map((item) => (
          <button
            key={item.id}
            className={`nav-item ${current === item.id ? 'active' : ''}`}
            onClick={() => onNavigate(item.id)}
          >
            <span className="nav-icon" aria-hidden>{item.icon}</span>
            {item.label}
          </button>
        ))}
      </nav>
      <footer className="sidebar-foot">Advanced Programming project</footer>
    </aside>
  );
}
