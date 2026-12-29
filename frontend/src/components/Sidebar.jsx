export const NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: '▦' },
  { id: 'import', label: 'Data Import', icon: '⇪' },
  { id: 'data', label: 'Manage Data', icon: '☰' },
  { id: 'generate', label: 'Generate', icon: '⚙' },
  { id: 'timetable', label: 'Timetable', icon: '▤' },
  { id: 'reports', label: 'Reports', icon: '⎙' },
  { id: 'requests', label: 'Student Requests', icon: '✉' },
  { id: 'account', label: 'Change Password', icon: '⚿' },
];

export default function Sidebar({ current, onNavigate, user, onLogout }) {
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
      <footer className="sidebar-foot">
        <span>Signed in as <strong>{user.name}</strong></span>
        <button className="nav-item" onClick={onLogout}>Log out</button>
      </footer>
    </aside>
  );
}
