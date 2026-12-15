import { useEffect, useState } from 'react';
import Sidebar, { NAV } from './components/Sidebar.jsx';
import Dashboard from './pages/Dashboard.jsx';
import DataImport from './pages/DataImport.jsx';
import DataManager from './pages/DataManager.jsx';
import Generate from './pages/Generate.jsx';
import Timetable from './pages/Timetable.jsx';
import Reports from './pages/Reports.jsx';

const PAGES = {
  dashboard: Dashboard,
  import: DataImport,
  data: DataManager,
  generate: Generate,
  timetable: Timetable,
  reports: Reports,
};

const fromHash = () => {
  const id = window.location.hash.replace('#/', '');
  return NAV.some((n) => n.id === id) ? id : 'dashboard';
};

export default function App() {
  const [page, setPage] = useState(fromHash);

  useEffect(() => {
    const onHash = () => setPage(fromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const navigate = (id) => {
    window.location.hash = `/${id}`;
  };

  const Page = PAGES[page];
  return (
    <div className="app">
      <Sidebar current={page} onNavigate={navigate} />
      <main className="content">
        <Page navigate={navigate} />
      </main>
    </div>
  );
}
