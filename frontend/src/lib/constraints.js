// Shared constraint checker: used by the timetable, dashboard and reports.
// Mirrors Section 6 of the proposal (hard + soft constraints).
import { enrolmentCounts } from '../data/sampleData.js';

export const WEIGHTS = { hard: 1000, soft: 1 };

const slotKey = (e) => `${e.day}-${e.slot}`;

export function evaluate(schedule, data) {
  const hard = [];
  const soft = [];
  if (!schedule || schedule.length === 0) {
    return { hard, soft, softTotal: 0, fitness: 0, quality: 0 };
  }
  const { students, rooms, period } = data;
  const enrolment = enrolmentCounts(data);
  const roomById = Object.fromEntries(rooms.map((r) => [r.id, r]));
  const examOf = Object.fromEntries(schedule.map((e) => [e.courseId, e]));
  const slotsPerDay = period.slots.length;

  // Every course needs an exam (e.g. a course added after the last run)
  for (const c of data.courses) {
    if (!examOf[c.id]) hard.push({ type: 'Not scheduled', courses: [c.id], message: `${c.id} has no exam slot yet` });
  }

  // H5: inside exam period
  for (const e of schedule) {
    if (e.day < 0 || e.day >= period.days || e.slot < 0 || e.slot >= slotsPerDay) {
      hard.push({ type: 'Outside period', courses: [e.courseId], message: `${e.courseId} is outside the exam period` });
    }
  }

  // H2: room capacity, H3: room double booking, H4: invigilator double booking
  const roomUse = {};
  const invUse = {};
  for (const e of schedule) {
    const cap = e.rooms.reduce((sum, id) => sum + (roomById[id]?.capacity || 0), 0);
    if (cap < (enrolment[e.courseId] || 0)) {
      hard.push({ type: 'Room capacity', courses: [e.courseId], message: `${e.courseId} needs ${enrolment[e.courseId]} seats but has ${cap}` });
    }
    for (const r of e.rooms) {
      const k = `${slotKey(e)}-${r}`;
      if (roomUse[k]) {
        hard.push({ type: 'Room clash', courses: [roomUse[k], e.courseId], message: `${roomById[r]?.name || r} hosts ${roomUse[k]} and ${e.courseId} at once` });
      } else roomUse[k] = e.courseId;
    }
    for (const inv of e.invigilators || []) {
      const k = `${slotKey(e)}-${inv}`;
      if (invUse[k]) {
        hard.push({ type: 'Invigilator clash', courses: [invUse[k], e.courseId], message: `Invigilator ${inv} is in ${invUse[k]} and ${e.courseId} at once` });
      } else invUse[k] = e.courseId;
    }
  }

  // H1: student clashes, S1: >2 per day, S2: back-to-back
  const clashPairs = new Set();
  let overloaded = 0;
  let backToBack = 0;
  for (const s of students) {
    const exams = s.courses.map((c) => examOf[c]).filter(Boolean);
    const bySlot = {};
    const perDay = {};
    for (const e of exams) {
      const k = slotKey(e);
      if (bySlot[k]) {
        const pair = [bySlot[k], e.courseId].sort().join('|');
        if (!clashPairs.has(pair)) {
          clashPairs.add(pair);
          hard.push({ type: 'Student clash', courses: pair.split('|'), message: `Students take both ${pair.replace('|', ' and ')} in the same slot` });
        }
      } else bySlot[k] = e.courseId;
      perDay[e.day] = (perDay[e.day] || []).concat(e.slot);
    }
    for (const slots of Object.values(perDay)) {
      if (slots.length > 2) overloaded++;
      const sorted = [...slots].sort((a, b) => a - b);
      for (let i = 1; i < sorted.length; i++) if (sorted[i] - sorted[i - 1] === 1) backToBack++;
    }
  }
  if (overloaded) soft.push({ type: 'Overloaded day', count: overloaded, message: `${overloaded} student-days with more than two exams` });
  if (backToBack) soft.push({ type: 'Back-to-back', count: backToBack, message: `${backToBack} back-to-back exam pairs` });

  // S5: invigilation balance
  const duties = {};
  for (const e of schedule) for (const i of e.invigilators || []) duties[i] = (duties[i] || 0) + 1;
  const counts = Object.values(duties);
  if (counts.length) {
    const spread = Math.max(...counts) - Math.min(...counts);
    if (spread > 1) soft.push({ type: 'Unbalanced duties', count: spread - 1, message: `Invigilation load differs by ${spread} duties` });
  }

  const softTotal = soft.reduce((n, v) => n + v.count, 0);
  const fitness = 1 / (1 + WEIGHTS.hard * hard.length + WEIGHTS.soft * softTotal);
  const quality = hard.length ? 0 : Math.round(100 / (1 + softTotal / 50));
  return { hard, soft, softTotal, fitness, quality };
}

export function dateForDay(period, day) {
  const d = new Date(period.startDate + 'T00:00:00');
  d.setDate(d.getDate() + day);
  return d;
}

export function formatDay(period, day) {
  return dateForDay(period, day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}
