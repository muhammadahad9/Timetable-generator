"""Exam scheduler.

1. Build a conflict graph: exams are nodes, an edge means a shared student.
2. Colour it with DSATUR or Welsh-Powell; each colour is a time slot.
3. Allocate rooms (best fit, split large exams) and invigilators (least loaded).
4. Improve soft constraints with hill climbing, never accepting a hard violation.
"""
import time

from .constraints import enrolment_counts, evaluate


class SchedulingError(Exception):
    pass


def build_conflict_graph(data):
    adj = {c["id"]: {} for c in data["courses"]}
    for student in data["students"]:
        courses = [c for c in student["courses"] if c in adj]
        for i, a in enumerate(courses):
            for b in courses[i + 1:]:
                adj[a][b] = adj[a].get(b, 0) + 1
                adj[b][a] = adj[b].get(a, 0) + 1
    return adj


def pick_rooms(rooms, busy, seats):
    free = [r for r in rooms if r["id"] not in busy]
    single = sorted((r for r in free if r["capacity"] >= seats), key=lambda r: r["capacity"])
    if single:
        return [single[0]["id"]]
    chosen, left = [], seats
    for r in sorted(free, key=lambda r: -r["capacity"]):
        if left <= 0:
            break
        chosen.append(r["id"])
        left -= r["capacity"]
    return chosen if left <= 0 else None


def pick_invigilators(invigilators, busy, load, count):
    free = [i for i in invigilators if i["id"] not in busy]
    free.sort(key=lambda i: load.get(i["id"], 0))
    return [i["id"] for i in free[:count]]


def colour(data, adj, algorithm):
    period = data["period"]
    per_day = len(period["slots"])
    total = period["days"] * per_day
    enrolment = enrolment_counts(data)
    slot_of, load, schedule = {}, {}, []
    room_busy = [set() for _ in range(total)]
    inv_busy = [set() for _ in range(total)]

    def place(cid):
        taken = {slot_of[n] for n in adj[cid] if n in slot_of}
        for s in range(total):
            if s in taken:
                continue
            rooms = pick_rooms(data["rooms"], room_busy[s], enrolment.get(cid, 0))
            if rooms is None:
                continue
            invs = pick_invigilators(data["invigilators"], inv_busy[s], load, len(rooms))
            if len(invs) < len(rooms):
                continue
            slot_of[cid] = s
            room_busy[s].update(rooms)
            inv_busy[s].update(invs)
            for i in invs:
                load[i] = load.get(i, 0) + 1
            schedule.append({"courseId": cid, "day": s // per_day, "slot": s % per_day,
                             "rooms": rooms, "invigilators": invs})
            return
        raise SchedulingError(f"Could not place {cid}: not enough slots, rooms or invigilators in the exam period")

    if algorithm == "welsh-powell":
        for cid in sorted(adj, key=lambda c: (-len(adj[c]), -enrolment.get(c, 0))):
            place(cid)
    else:  # DSATUR: most saturated first, ties by degree then size
        left = list(adj)
        while left:
            best = max(left, key=lambda c: (len({slot_of[n] for n in adj[c] if n in slot_of}),
                                            len(adj[c]), enrolment.get(c, 0)))
            place(best)
            left.remove(best)
    return schedule


def move_exam(schedule, data, course_id, day, slot):
    """Re-place one exam at (day, slot), keeping every other exam fixed."""
    old = next((e for e in schedule if e["courseId"] == course_id), None)
    if old is None:
        raise SchedulingError(f"{course_id} is not in the timetable")
    enrolment = enrolment_counts(data)
    others = [e for e in schedule if e["courseId"] != course_id]
    here = [e for e in others if e["day"] == day and e["slot"] == slot]
    room_busy = {r for e in here for r in e["rooms"]}
    inv_busy = {i for e in here for i in e["invigilators"]}
    load = {}
    for e in others:
        for i in e["invigilators"]:
            load[i] = load.get(i, 0) + 1
    rooms = pick_rooms(data["rooms"], room_busy, enrolment.get(course_id, 0))
    if rooms is None:
        rooms = old["rooms"]
    invs = pick_invigilators(data["invigilators"], inv_busy, load, len(rooms))
    moved = {**old, "day": day, "slot": slot, "rooms": rooms, "invigilators": invs or old["invigilators"]}
    return [moved if e["courseId"] == course_id else e for e in schedule]


def _seeded(seed):
    state = seed & 0xFFFFFFFF

    def rand():
        nonlocal state
        state = (state * 1664525 + 1013904223) & 0xFFFFFFFF
        return state / 4294967296

    return rand


def generate(data, algorithm="dsatur", iterations=400, seed=7):
    """Full pipeline. Returns (schedule, stats)."""
    if not data["courses"]:
        raise SchedulingError("Add at least one course first")
    started = time.perf_counter()
    adj = build_conflict_graph(data)
    schedule = colour(data, adj, algorithm)
    initial = best = evaluate(schedule, data)
    history = [best["fitness"]]
    rand = _seeded(seed)
    days, slots = data["period"]["days"], len(data["period"]["slots"])

    for i in range(iterations):
        exam = schedule[int(rand() * len(schedule))]
        day, slot = int(rand() * days), int(rand() * slots)
        if exam["day"] == day and exam["slot"] == slot:
            continue
        candidate = move_exam(schedule, data, exam["courseId"], day, slot)
        result = evaluate(candidate, data)
        if not result["hard"] and result["fitness"] >= best["fitness"]:
            schedule, best = candidate, result
        if i % 10 == 0:
            history.append(best["fitness"])

    stats = {
        "ms": (time.perf_counter() - started) * 1000,
        "algorithm": algorithm,
        "iterations": iterations,
        "exams": len(adj),
        "edges": sum(len(n) for n in adj.values()) // 2,
        "slotsUsed": len({(e["day"], e["slot"]) for e in schedule}),
        "initialSoft": initial["softTotal"],
        "finalSoft": best["softTotal"],
        "history": history,
    }
    return schedule, stats
