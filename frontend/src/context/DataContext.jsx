import { createContext, useContext, useMemo, useState } from 'react';
import {
  sampleCourses,
  sampleRooms,
  sampleInvigilators,
  sampleStudents,
  samplePeriod,
  buildSampleSchedule,
} from '../data/sampleData.js';
import { evaluate } from '../lib/constraints.js';

const DataContext = createContext(null);

const initialData = {
  courses: sampleCourses,
  rooms: sampleRooms,
  invigilators: sampleInvigilators,
  students: sampleStudents,
  period: samplePeriod,
};

export function DataProvider({ children }) {
  const [data, setData] = useState(initialData);
  const [schedule, setSchedule] = useState(() => buildSampleSchedule(initialData));
  const [lastRun, setLastRun] = useState(null); // { ms, algorithm, at }

  const report = useMemo(() => evaluate(schedule, data), [schedule, data]);

  const value = {
    data,
    schedule,
    report,
    lastRun,
    setSchedule,
    setLastRun,
    /** Replace one collection: 'courses' | 'rooms' | 'invigilators' | 'students' */
    setCollection: (key, items) => setData((d) => ({ ...d, [key]: items })),
    setPeriod: (period) => setData((d) => ({ ...d, period })),
    resetData: () => {
      setData(initialData);
      setSchedule(buildSampleSchedule(initialData));
      setLastRun(null);
    },
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used inside DataProvider');
  return ctx;
}
