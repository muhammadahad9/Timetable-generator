// Exam scheduler (client-side prototype of the Python engine).
// 1. Build a conflict graph: exams are nodes, an edge means a shared student.
// 2. Colour it with DSATUR or Welsh-Powell; each colour is a time slot.
// 3. Allocate rooms (best fit, split large exams) and invigilators (least loaded).
// 4. Improve soft constraints with hill climbing, never accepting a hard violation.
import { enrolmentCounts } from '../data/sampleData.js';
import { evaluate } from './constraints.js';

export function buildConflictGraph(data) {
  const adj = new Map(data.courses.map((c) => [c.id, new Map()]));
  for (const s of data.students) {
    const cs = s.courses.filter((c) => adj.has(c));
    for (let i = 0; i < cs.length; i++) {
      for (let j = i + 1; j < cs.length; j++) {
        const a = adj.get(cs[i]);
        const b = adj.get(cs[j]);
        a.set(cs[j], (a.get(cs[j]) || 0) + 1); // edge weight = shared students
        b.set(cs[i], (b.get(cs[i]) || 0) + 1);
      }
    }
  }
  let edges = 0;
  for (const m of adj.values()) edges += m.size;
  return { adj, nodes: [...adj.keys()], edges: edges / 2 };
}

/** Chooses room ids for `seats` students from rooms not in `busy`. */
function pickRooms(rooms, busy, seats) {
  const free = rooms.filter((r) => !busy.has(r.id));
  const single = free.filter((r) => r.capacity >= seats).sort((a, b) => a.capacity - b.capacity)[0];
  if (single) return [single.id];
  const chosen = [];
  let left = seats;
  for (const r of [...free].sort((a, b) => b.capacity - a.capacity)) {
    if (left <= 0) break;
    chosen.push(r.id);
    left -= r.capacity;
  }
  return left <= 0 ? chosen : null;
}

function pickInvigilators(invigilators, busy, load, count) {
  return invigilators
    .filter((i) => !busy.has(i.id))
    .sort((a, b) => (load[a.id] || 0) - (load[b.id] || 0))
    .slice(0, count)
    .map((i) => i.id);
}

function order(graph, enrolment, algorithm) {
  const degree = (id) => graph.adj.get(id).size;
  if (algorithm === 'welsh-powell') {
    return [...graph.nodes].sort((a, b) => degree(b) - degree(a) || enrolment[b] - enrolment[a]);
  }
  return null; // DSATUR picks dynamically
}

/**
 * Graph colouring with room/invigilator feasibility. Returns a schedule
 * or throws when the exam period is too small.
 */
function colour(data, graph, algorithm) {
  const { rooms, invigilators, period } = data;
  const total = period.days * period.slots.length;
  const enrolment = enrolmentCounts(data);
  const slotOf = {};
  const roomBusy = Array.from({ length: total }, () => new Set());
  const invBusy = Array.from({ length: total }, () => new Set());
  const load = {};
  const schedule = [];

  const place = (id) => {
    const taken = new Set([...graph.adj.get(id).keys()].filter((n) => n in slotOf).map((n) => slotOf[n]));
    for (let s = 0; s < total; s++) {
      if (taken.has(s)) continue;
      const r = pickRooms(rooms, roomBusy[s], enrolment[id] || 0);
      if (!r) continue;
      const inv = pickInvigilators(invigilators, invBusy[s], load, r.length);
      if (inv.length < r.length) continue;
      slotOf[id] = s;
      r.forEach((x) => roomBusy[s].add(x));
      inv.forEach((x) => { invBusy[s].add(x); load[x] = (load[x] || 0) + 1; });
      schedule.push({ courseId: id, day: Math.floor(s / period.slots.length), slot: s % period.slots.length, rooms: r, invigilators: inv });
      return;
    }
    throw new Error(`Could not place ${id}: not enough slots, rooms or invigilators in the exam period`);
  };

  const fixed = order(graph, enrolment, algorithm);
  if (fixed) {
    fixed.forEach(place);
  } else {
    // DSATUR: next = highest saturation (distinct neighbour colours), ties by degree.
    const left = new Set(graph.nodes);
    while (left.size) {
      let best = null;
      let bestKey = [-1, -1, -1];
      for (const id of left) {
        const nb = [...graph.adj.get(id).keys()];
        const sat = new Set(nb.filter((n) => n in slotOf).map((n) => slotOf[n])).size;
        const key = [sat, nb.length, enrolment[id] || 0];
        if (key[0] > bestKey[0] || (key[0] === bestKey[0] && (key[1] > bestKey[1] || (key[1] === bestKey[1] && key[2] > bestKey[2])))) {
          best = id;
          bestKey = key;
        }
      }
      place(best);
      left.delete(best);
    }
  }
  return schedule;
}

/** Re-place one exam at (day, slot), keeping every other exam fixed. */
export function moveExam(schedule, data, courseId, day, slot) {
  const enrolment = enrolmentCounts(data);
  const others = schedule.filter((e) => e.courseId !== courseId);
  const here = others.filter((e) => e.day === day && e.slot === slot);
  const roomBusy = new Set(here.flatMap((e) => e.rooms));
  const invBusy = new Set(here.flatMap((e) => e.invigilators));
  const load = {};
  others.forEach((e) => e.invigilators.forEach((i) => { load[i] = (load[i] || 0) + 1; }));
  const old = schedule.find((e) => e.courseId === courseId);
  const rooms = pickRooms(data.rooms, roomBusy, enrolment[courseId] || 0) || old.rooms;
  const inv = pickInvigilators(data.invigilators, invBusy, load, rooms.length);
  const moved = { ...old, day, slot, rooms, invigilators: inv.length ? inv : old.invigilators };
  return schedule.map((e) => (e.courseId === courseId ? moved : e));
}

function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/**
 * Full pipeline. Returns { schedule, stats }.
 * options: { algorithm: 'dsatur' | 'welsh-powell', iterations, seed }
 */
export function generate(data, options = {}) {
  const { algorithm = 'dsatur', iterations = 400, seed = 7 } = options;
  const t0 = performance.now();
  const graph = buildConflictGraph(data);
  let schedule = colour(data, graph, algorithm);
  const initial = evaluate(schedule, data);
  let best = initial;
  const history = [best.fitness];
  const rand = seeded(seed);
  const { days, slots } = data.period;

  for (let i = 0; i < iterations; i++) {
    const exam = schedule[Math.floor(rand() * schedule.length)];
    const day = Math.floor(rand() * days);
    const slot = Math.floor(rand() * slots.length);
    if (exam.day === day && exam.slot === slot) continue;
    const candidate = moveExam(schedule, data, exam.courseId, day, slot);
    const r = evaluate(candidate, data);
    if (r.hard.length === 0 && r.fitness >= best.fitness) {
      schedule = candidate;
      best = r;
    }
    if (i % 10 === 0) history.push(best.fitness);
  }

  const ms = performance.now() - t0;
  return {
    schedule,
    stats: {
      ms,
      algorithm,
      iterations,
      exams: graph.nodes.length,
      edges: graph.edges,
      slotsUsed: new Set(schedule.map((e) => `${e.day}-${e.slot}`)).size,
      initialSoft: initial.softTotal,
      finalSoft: best.softTotal,
      history,
    },
  };
}
