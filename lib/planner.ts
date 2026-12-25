// The weekly planner's model: pure logic over blocks, the week's geometry,
// the example week, starter templates and the browser storage that keeps a
// visitor's plans local (P7). No React, no DOM — the tool renders from it and
// the site's checks recompute with it.

export type Colour = "berry" | "pine" | "slate" | "ochre";
export const COLOURS: Colour[] = ["berry", "pine", "slate", "ochre"];

export type Task = {
  id: string;
  name: string;
  colour: Colour;
  day: number; // 0 = Monday … 6 = Sunday
  start: number; // minutes from midnight
  dur: number; // minutes
};

export const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const DAY_START = 8 * 60; // 8:00
export const DAY_END = 18 * 60; // 18:00
export const HOUR_PX_WEEK = 56;
export const HOUR_PX_DAY = 96;
export const DURATIONS = [15, 30, 45, 60, 90, 120, 180];
export const MAX_SAVED_PLANS = 3;

export function formatDur(min: number): string {
  if (min < 60) return `${min} min`;
  const h = min / 60;
  return `${Number.isInteger(h) ? h : h.toFixed(1)} h`;
}

export function formatClock(min: number, clock24: boolean): string {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  const mm = String(m).padStart(2, "0");
  if (clock24) return `${String(h).padStart(2, "0")}:${mm}`;
  const ampm = h < 12 ? "am" : "pm";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mm} ${ampm}`;
}

/** Monday–Sunday of the week containing `now`, as "Dec 29 – Jan 4". */
export function weekRange(now: Date): string {
  const fmt = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });
  const day = (now.getDay() + 6) % 7; // 0 = Monday
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day);
  const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
  return `${fmt.format(monday)} – ${fmt.format(sunday)}`;
}

export function overlaps(a: Task, b: Task): boolean {
  return a.day === b.day && a.start < b.start + b.dur && b.start < a.start + a.dur;
}

/**
 * Lanes for placed blocks: overlapping blocks on one day share the day
 * column's width side by side, so a clash is visible at once (T1).
 */
export function lanes(tasks: Task[]): Map<string, { lane: number; lanes: number }> {
  const out = new Map<string, { lane: number; lanes: number }>();
  const days = [...new Set(tasks.map((t) => t.day))];
  for (const day of days) {
    const dayTasks = tasks
      .filter((t) => t.day === day)
      .sort((a, b) => a.start - b.start || a.dur - b.dur);
    // Split the day into overlapping clusters, then give each cluster's
    // members one lane each.
    const clusters: Task[][] = [];
    let cluster: Task[] = [];
    let clusterEnd = -1;
    for (const t of dayTasks) {
      if (cluster.length && t.start >= clusterEnd) {
        clusters.push(cluster);
        cluster = [];
        clusterEnd = -1;
      }
      cluster.push(t);
      clusterEnd = Math.max(clusterEnd, t.start + t.dur);
    }
    if (cluster.length) clusters.push(cluster);
    for (const c of clusters) {
      const ends: number[] = [];
      const laneOf = new Map<string, number>();
      for (const t of c) {
        let lane = ends.findIndex((end) => end <= t.start);
        if (lane === -1) {
          lane = ends.length;
          ends.push(0);
        }
        ends[lane] = t.start + t.dur;
        laneOf.set(t.id, lane);
      }
      for (const t of c) out.set(t.id, { lane: laneOf.get(t.id) as number, lanes: ends.length });
    }
  }
  return out;
}

/** First free 30-minute-aligned slot that fits the task, scanning Monday onward. */
export function findFreeSlot(tasks: Task[], dur: number): { day: number; start: number } | null {
  for (let day = 0; day < 7; day++) {
    const busy = tasks.filter((t) => t.day === day).sort((a, b) => a.start - b.start);
    let t = DAY_START;
    for (const b of busy) {
      if (b.start - t >= dur) return { day, start: t };
      t = Math.max(t, b.start + b.dur);
    }
    if (DAY_END - t >= dur) return { day, start: t };
  }
  return null;
}

export function snap(min: number): number {
  return Math.max(DAY_START, Math.min(DAY_END, Math.round(min / 30) * 30));
}

let seq = 0;
export function newId(prefix = "t"): string {
  seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${seq}`;
}

/**
 * The example week: one block teaches each move — a long deep-work block,
 * a colour-coded gym visit, a deliberate overlap on Wednesday, room left
 * free on the weekend. Rendered as a sample (data-shipsite-sample).
 */
export function exampleWeek(): Task[] {
  const mk = (name: string, colour: Colour, day: number, start: number, dur: number): Task => ({
    id: newId("ex"),
    name,
    colour,
    day,
    start,
    dur,
  });
  return [
    mk("Deep work on report", "pine", 0, 9 * 60, 90),
    mk("Team sync", "berry", 0, 11 * 60, 30),
    mk("Deep work on report", "pine", 1, 9 * 60, 120),
    mk("Gym", "berry", 1, 12 * 60, 45),
    mk("1:1 design review", "ochre", 2, 9 * 60 + 30, 90),
    mk("Team sync", "berry", 2, 10 * 60, 30), // deliberate overlap
    mk("Deep work on report", "pine", 3, 8 * 60 + 30, 120),
    mk("Admin hour", "slate", 3, 16 * 60, 60),
    mk("Planning next week", "pine", 4, 9 * 60, 60),
    mk("Gym", "berry", 4, 17 * 60, 60),
  ];
}

/** Starter templates the free tier keeps (with saved plans) in the browser. */
export type Starter = { name: string; tasks: Task[] };

export function starterTemplates(): Starter[] {
  const mk = (name: string, colour: Colour, day: number, start: number, dur: number): Task => ({
    id: newId("tp"),
    name,
    colour,
    day,
    start,
    dur,
  });
  return [
    {
      name: "Weekly reset",
      tasks: [
        mk("Review last week", "pine", 0, 9 * 60, 30),
        mk("Plan this week", "pine", 0, 9 * 60 + 30, 60),
        mk("Deep work on report", "berry", 1, 9 * 60, 120),
        mk("Deep work on report", "berry", 2, 9 * 60, 120),
        mk("Inbox & admin", "slate", 4, 16 * 60, 60),
        mk("Weekly review", "ochre", 4, 17 * 60, 30),
      ],
    },
    {
      name: "Deep-work day",
      tasks: [
        mk("Deep work block 1", "pine", 1, 8 * 60, 120),
        mk("Break", "ochre", 1, 10 * 60, 30),
        mk("Deep work block 2", "pine", 1, 10 * 60 + 30, 120),
        mk("Lunch", "ochre", 1, 12 * 60 + 30, 60),
        mk("Review & plan tomorrow", "slate", 1, 17 * 60, 30),
      ],
    },
    {
      name: "Admin day",
      tasks: [
        mk("Inbox sweep", "slate", 3, 9 * 60, 45),
        mk("Calls & follow-ups", "berry", 3, 10 * 60, 90),
        mk("Paperwork & filings", "slate", 3, 13 * 60, 90),
        mk("Plan tomorrow", "ochre", 3, 16 * 60 + 30, 30),
      ],
    },
  ];
}

// ---- Browser storage: the visitor's plans stay on their device (P7) ----

export type SavedPlan = { id: string; name: string; savedAt: number; tasks: Task[] };

const STATE_KEY = "tbp:state:v1";
const SAVED_KEY = "tbp:saved:v1";
const EXPORTS_KEY = "tbp:exports:v1";

export type StoredState = { tasks: Task[]; clock24: boolean; example: boolean; seen: boolean };

export function loadState(): StoredState | null {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredState;
    if (!parsed || !Array.isArray(parsed.tasks)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveState(state: StoredState): void {
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable — the tool keeps working without persistence */
  }
}

export function loadSaved(): SavedPlan[] {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    const parsed = raw ? (JSON.parse(raw) as SavedPlan[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Adds a plan; returns "full" when the free tier's 3 saved plans are taken. */
export function addSaved(name: string, tasks: Task[]): SavedPlan[] | "full" {
  const saved = loadSaved();
  if (saved.length >= MAX_SAVED_PLANS) return "full";
  const next = [
    ...saved,
    { id: newId("p"), name: name.trim() || `Plan ${saved.length + 1}`, savedAt: Date.now(), tasks },
  ];
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(next));
  } catch {
    return "full";
  }
  return next;
}

export function removeSaved(id: string): SavedPlan[] {
  const next = loadSaved().filter((p) => p.id !== id);
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(next));
  } catch {
    /* keep working with the in-memory list */
  }
  return next;
}

export function loadExports(): number {
  try {
    return Number(localStorage.getItem(EXPORTS_KEY) ?? "0") || 0;
  } catch {
    return 0;
  }
}

export function bumpExports(): number {
  const n = loadExports() + 1;
  try {
    localStorage.setItem(EXPORTS_KEY, String(n));
  } catch {
    /* counting only */
  }
  return n;
}
