"""Hard and soft constraint checker (Python twin of frontend/src/lib/constraints.js)."""
import math

HARD_WEIGHT = 1000
SOFT_WEIGHT = 1


def enrolment_counts(data):
    counts = {}
    for student in data["students"]:
        for course in student["courses"]:
            counts[course] = counts.get(course, 0) + 1
    return counts


def evaluate(schedule, data):
    hard, soft = [], []
    if not schedule:
        return {"hard": hard, "soft": soft, "softTotal": 0, "fitness": 0, "quality": 0}
    students, period = data["students"], data["period"]
    enrolment = enrolment_counts(data)
    rooms = {r["id"]: r for r in data["rooms"]}
    exam_of = {e["courseId"]: e for e in schedule}

    def violation(kind, courses, message):
        hard.append({"type": kind, "courses": courses, "message": message})

    for course in data["courses"]:
        if course["id"] not in exam_of:
            violation("Not scheduled", [course["id"]], f"{course['id']} has no exam slot yet")

    for e in schedule:
        if not (0 <= e["day"] < period["days"] and 0 <= e["slot"] < len(period["slots"])):
            violation("Outside period", [e["courseId"]], f"{e['courseId']} is outside the exam period")

    room_use, inv_use = {}, {}
    for e in schedule:
        cid = e["courseId"]
        capacity = sum(rooms[r]["capacity"] for r in e["rooms"] if r in rooms)
        if capacity < enrolment.get(cid, 0):
            violation("Room capacity", [cid], f"{cid} needs {enrolment.get(cid, 0)} seats but has {capacity}")
        for r in e["rooms"]:
            key = (e["day"], e["slot"], r)
            if key in room_use:
                name = rooms.get(r, {}).get("name", r)
                violation("Room clash", [room_use[key], cid], f"{name} hosts {room_use[key]} and {cid} at once")
            else:
                room_use[key] = cid
        for i in e["invigilators"]:
            key = (e["day"], e["slot"], i)
            if key in inv_use:
                violation("Invigilator clash", [inv_use[key], cid], f"Invigilator {i} is in {inv_use[key]} and {cid} at once")
            else:
                inv_use[key] = cid

    clashes, overloaded, back_to_back = set(), 0, 0
    for student in students:
        by_slot, per_day = {}, {}
        for cid in student["courses"]:
            e = exam_of.get(cid)
            if not e:
                continue
            key = (e["day"], e["slot"])
            if key in by_slot:
                pair = tuple(sorted((by_slot[key], cid)))
                if pair not in clashes:
                    clashes.add(pair)
                    violation("Student clash", list(pair), f"Students take both {pair[0]} and {pair[1]} in the same slot")
            else:
                by_slot[key] = cid
            per_day.setdefault(e["day"], []).append(e["slot"])
        for slots in per_day.values():
            overloaded += len(slots) > 2
            ordered = sorted(slots)
            back_to_back += sum(b - a == 1 for a, b in zip(ordered, ordered[1:]))
    if overloaded:
        soft.append({"type": "Overloaded day", "count": overloaded, "message": f"{overloaded} student-days with more than two exams"})
    if back_to_back:
        soft.append({"type": "Back-to-back", "count": back_to_back, "message": f"{back_to_back} back-to-back exam pairs"})

    duties = {}
    for e in schedule:
        for i in e["invigilators"]:
            duties[i] = duties.get(i, 0) + 1
    if duties:
        spread = max(duties.values()) - min(duties.values())
        if spread > 1:
            soft.append({"type": "Unbalanced duties", "count": spread - 1, "message": f"Invigilation load differs by {spread} duties"})

    soft_total = sum(v["count"] for v in soft)
    fitness = 1 / (1 + HARD_WEIGHT * len(hard) + SOFT_WEIGHT * soft_total)
    quality = 0 if hard else math.floor(100 / (1 + soft_total / 50) + 0.5)
    return {"hard": hard, "soft": soft, "softTotal": soft_total, "fitness": fitness, "quality": quality}
