// Conflict graph shown on the Generate screen. The scheduler itself runs in the
// Python backend (backend/app/scheduler.py).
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
