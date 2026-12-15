// Sample institutional data used until the backend API is ready.
// Deterministic pseudo-random generator so every run looks the same.
function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

export const sampleCourses = [
  { id: 'CS101', name: 'Programming Fundamentals', department: 'CS' },
  { id: 'CS201', name: 'Data Structures', department: 'CS' },
  { id: 'CS301', name: 'Algorithms', department: 'CS' },
  { id: 'CS305', name: 'Advanced Programming', department: 'CS' },
  { id: 'CS310', name: 'Database Systems', department: 'CS' },
  { id: 'CS320', name: 'Operating Systems', department: 'CS' },
  { id: 'CS330', name: 'Computer Networks', department: 'CS' },
  { id: 'SE210', name: 'Software Engineering', department: 'SE' },
  { id: 'SE315', name: 'Software Testing', department: 'SE' },
  { id: 'AI350', name: 'Artificial Intelligence', department: 'AI' },
  { id: 'AI360', name: 'Machine Learning', department: 'AI' },
  { id: 'MT101', name: 'Calculus I', department: 'Math' },
  { id: 'MT201', name: 'Linear Algebra', department: 'Math' },
  { id: 'MT205', name: 'Probability & Statistics', department: 'Math' },
  { id: 'EN101', name: 'Communication Skills', department: 'Humanities' },
  { id: 'PK101', name: 'Pakistan Studies', department: 'Humanities' },
];

export const sampleRooms = [
  { id: 'R1', name: 'Main Hall', capacity: 120 },
  { id: 'R2', name: 'Lab A', capacity: 40 },
  { id: 'R3', name: 'Lab B', capacity: 40 },
  { id: 'R4', name: 'Room 101', capacity: 60 },
  { id: 'R5', name: 'Room 102', capacity: 60 },
  { id: 'R6', name: 'Seminar Room', capacity: 30 },
];

export const sampleInvigilators = [
  { id: 'I1', name: 'Dr. Ayesha Khan', department: 'CS' },
  { id: 'I2', name: 'Mr. Bilal Ahmed', department: 'CS' },
  { id: 'I3', name: 'Ms. Sana Tariq', department: 'SE' },
  { id: 'I4', name: 'Dr. Usman Ali', department: 'AI' },
  { id: 'I5', name: 'Mr. Hamza Raza', department: 'Math' },
  { id: 'I6', name: 'Ms. Fatima Noor', department: 'Humanities' },
  { id: 'I7', name: 'Dr. Imran Shah', department: 'CS' },
  { id: 'I8', name: 'Ms. Hira Javed', department: 'Math' },
];

// Students belong to a year cohort and mostly take that year's courses,
// with the occasional repeat from another year (like real enrolment data).
const COHORTS = [
  ['CS101', 'MT101', 'EN101', 'PK101'],
  ['CS201', 'MT201', 'SE210', 'MT205'],
  ['CS301', 'CS305', 'CS310', 'CS320', 'SE315'],
  ['CS330', 'AI350', 'AI360'],
];

function buildStudents(count) {
  const rand = rng(42);
  const students = [];
  for (let i = 1; i <= count; i++) {
    const year = (i - 1) % COHORTS.length;
    const own = COHORTS[year].filter(() => rand() < 0.85);
    if (own.length === 0) own.push(COHORTS[year][0]);
    if (rand() < 0.15) {
      const other = COHORTS[(year + 1 + Math.floor(rand() * 3)) % COHORTS.length];
      const repeat = other[Math.floor(rand() * other.length)];
      if (!own.includes(repeat)) own.push(repeat);
    }
    students.push({
      id: `S${String(i).padStart(3, '0')}`,
      name: `Student ${i}`,
      courses: own,
    });
  }
  return students;
}

export const sampleStudents = buildStudents(360);

export const samplePeriod = {
  startDate: '2027-01-11',
  days: 6,
  slots: ['09:00 - 11:00', '12:00 - 14:00', '15:00 - 17:00'],
};

/**
 * A naive "one exam per slot" timetable so every screen has something
 * to show before the real scheduler is wired in.
 */
export function buildSampleSchedule(data) {
  const { courses, rooms, invigilators, period } = data;
  const enrolment = enrolmentCounts(data);
  const byCapacity = [...rooms].sort((a, b) => b.capacity - a.capacity);
  return courses.map((c, i) => {
    let needed = enrolment[c.id] || 0;
    const assigned = [];
    for (const r of byCapacity) {
      if (needed <= 0) break;
      assigned.push(r.id);
      needed -= r.capacity;
    }
    return {
      courseId: c.id,
      day: Math.floor(i / period.slots.length) % period.days,
      slot: i % period.slots.length,
      rooms: assigned,
      invigilators: [invigilators[i % invigilators.length].id],
    };
  });
}

export function enrolmentCounts({ students }) {
  const counts = {};
  for (const s of students) {
    for (const c of s.courses) counts[c] = (counts[c] || 0) + 1;
  }
  return counts;
}
