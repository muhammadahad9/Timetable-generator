import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api.js';
import { evaluate } from '../lib/constraints.js';

const DataContext = createContext(null);

export function DataProvider({ children }) {
  const [state, setState] = useState(null); // { data, schedule, lastRun }
  const [error, setError] = useState('');
  const latest = useRef(null);
  const queue = useRef(Promise.resolve()); // requests run one at a time, in order
  const timer = useRef(null);

  const apply = (next) => {
    latest.current = next;
    setState(next);
  };

  const send = (call) => {
    const result = queue.current.then(call);
    queue.current = result.catch(() => {});
    return result;
  };

  const load = () => {
    setError('');
    api.state().then(apply).catch((e) => setError(e.message));
  };

  useEffect(load, []);

  // Data edits are saved shortly after the last change.
  const flushData = () => {
    if (!timer.current) return;
    clearTimeout(timer.current);
    timer.current = null;
    const data = latest.current.data;
    send(() => api.saveData(data)).then(
      () => setError(''),
      (e) => setError(`Not saved: ${e.message}`)
    );
  };

  const editData = (change) => {
    const current = latest.current;
    const data = change(current.data);
    const ids = new Set(data.courses.map((c) => c.id));
    apply({ ...current, data, schedule: current.schedule.filter((e) => ids.has(e.courseId)) });
    clearTimeout(timer.current);
    timer.current = setTimeout(flushData, 400);
  };

  // Server actions replace the local state with what the backend returns.
  const run = async (call) => {
    flushData();
    const next = await send(call);
    apply(next);
    setError('');
    return next;
  };
  const report_ = (e) => setError(e.message);

  const report = useMemo(() => state && evaluate(state.schedule, state.data), [state]);

  if (!state) {
    return (
      <div className="card empty boot">
        {error ? (
          <>
            <p>{error}</p>
            <button className="btn primary" onClick={load}>Try again</button>
          </>
        ) : (
          <p>Loading…</p>
        )}
      </div>
    );
  }

  const value = {
    ...state,
    report,
    /** Throws if the backend cannot build a timetable. */
    generate: (options) => run(() => api.generate(options)),
    moveExam: (courseId, day, slot) => run(() => api.move(courseId, day, slot)).catch(report_),
    setSchedule: (schedule) => {
      apply({ ...latest.current, schedule }); // show the change at once, then save it
      return run(() => api.saveSchedule(schedule)).catch(report_);
    },
    /** Replace one collection: 'courses' | 'rooms' | 'invigilators' | 'students' */
    setCollection: (key, items) => editData((d) => ({ ...d, [key]: items })),
    setPeriod: (period) => editData((d) => ({ ...d, period })),
    resetData: () => run(() => api.reset()).catch(report_),
  };

  return (
    <DataContext.Provider value={value}>
      {error && <div className="api-error" role="alert">{error}</div>}
      {children}
    </DataContext.Provider>
  );
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
