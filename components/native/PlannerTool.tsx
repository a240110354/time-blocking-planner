"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent } from "react";
import {
  COLOURS,
  DAY_NAMES,
  DAY_START,
  DAY_END,
  DURATIONS,
  type Colour,
  type SavedPlan,
  type Task,
  formatDur,
  formatClock,
  weekRange,
  lanes,
  findFreeSlot,
  exampleWeek,
  starterTemplates,
  loadState,
  saveState,
  loadSaved,
  addSaved,
  removeSaved,
  loadExports,
  bumpExports,
} from "@/lib/planner";
import { exportPng, exportPdf, printPlanner } from "@/lib/planner-export";
import { track } from "@/lib/shipsite-events";
import { fill, type UiStrings } from "@/lib/ui-strings";

const GUTTER = 66; // time-label column, px
const HEAD = 36; // day-header row, px
const ROW_H = 40; // one hour row, px — dense enough that the grid, its chips and the export row share one screen
const ROWS = (DAY_END - DAY_START) / 60; // 10 hour rows
const SPAN = DAY_END - DAY_START; // minutes the grid spans

export default function PlannerTool({ strings }: { strings: UiStrings }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [clock24, setClock24] = useState(false);
  const [sample, setSample] = useState(false); // the preloaded tutorial week is on the grid
  const [touched, setTouched] = useState(false); // the visitor has made the plan their own
  const [view, setView] = useState<"week" | "day">("week");
  const [day, setDay] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCell, setOverCell] = useState<number | null>(null);
  const [name, setName] = useState("Project work");
  const firstNameFocus = useRef(true);
  const [dur, setDur] = useState(60);
  const [colour, setColour] = useState<Colour>("berry");
  const [formError, setFormError] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [undoTasks, setUndoTasks] = useState<Task[] | null>(null);
  const [saved, setSaved] = useState<SavedPlan[]>([]);
  const [savedFull, setSavedFull] = useState(false);
  const [exportsCount, setExportsCount] = useState(0);
  const [busyExport, setBusyExport] = useState<"png" | "pdf" | null>(null);
  const nameRef = useRef<HTMLInputElement | null>(null);

  const weekLabel = useMemo(() => weekRange(new Date()), []);
  const laneInfo = useMemo(() => lanes(tasks), [tasks]);

  // First load: the visitor's own plan if this browser has one, otherwise the
  // example week that teaches every move (T4).
  useEffect(() => {
    const stored = loadState();
    setDay((new Date().getDay() + 6) % 7); // Monday = 0
    if (stored) {
      setTasks(stored.tasks);
      setClock24(stored.clock24);
      setSample(stored.example);
      setTouched(!stored.example);
    } else {
      setTasks(exampleWeek());
      setSample(true);
    }
    setSaved(loadSaved());
    setExportsCount(loadExports());
  }, []);

  /** The plan after a visitor action: kept in state and in this browser. */
  const commit = useCallback(
    (next: Task[], keepSelection = false) => {
      setTasks(next);
      setSample(false);
      setTouched(true);
      setFormError(null);
      setNotice(null);
      if (!keepSelection) setSelected(null);
      saveState({ tasks: next, clock24, example: false, seen: true });
    },
    [clock24],
  );

  const [startTime, setStartTime] = useState("");
  const retry = useRef(false);
  const addTask = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError(strings.nameRequired);
      nameRef.current?.focus();
      return;
    }
    const job = { capability: "planner", operation: "tool-spec", ...(retry.current ? { retry: true } : {}) };
    track("task_start", job);
    const [hours, minutes] = startTime.split(":").map(Number);
    const start = hours * 60 + minutes;
    if (!Number.isInteger(dur) || dur < 15 || dur > DAY_END - DAY_START || (startTime && (!/^\d{1,2}:[0-5]\d$/.test(startTime) || start < DAY_START || start + dur > DAY_END))) {
      setFormError("Use at least 15 whole minutes and fit the task between 08:00 and 18:00 (HH:MM).");
      track("task_error", { ...job, reason: "invalid_input" });
      return;
    }
    const slot = startTime ? { day, start } : findFreeSlot(tasks, dur);
    if (!slot) {
      retry.current = true;
      track("task_error", { ...job, reason: "no_slot" });
      setFormError(strings.noSlotError);
      return;
    }
    const task: Task = { id: `t-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`, name: trimmed, colour, day: slot.day, start: slot.start, dur };
    commit([task, ...tasks]);
    retry.current = false;
    track("task_complete", job);
    if (view === "day") setDay(slot.day);
    setStartTime("");
    setName("");
    nameRef.current?.focus();
  };

  const place = (id: string, d: number, minutes: number) => {
    const t = tasks.find((x) => x.id === id);
    if (!t) return;
    let start = Math.round((minutes - DAY_START) / 15) * 15 + DAY_START;
    start = Math.max(DAY_START, Math.min(DAY_END - t.dur, start));
    if (t.day === d && t.start === start) return;
    commit(tasks.map((x) => (x.id === id ? { ...x, day: d, start } : x)));
  };

  const adjust = (id: string, delta: number) => {
    const t = tasks.find((x) => x.id === id);
    if (!t) return;
    const start = Math.max(DAY_START, Math.min(DAY_END - t.dur, t.start + delta));
    if (start === t.start) return;
    commit(tasks.map((x) => (x.id === id ? { ...x, start } : x)), true);
  };

  const shiftDay = (id: string, delta: number) => {
    const t = tasks.find((x) => x.id === id);
    if (!t) return;
    const d = Math.max(0, Math.min(6, t.day + delta));
    if (d === t.day) return;
    commit(tasks.map((x) => (x.id === id ? { ...x, day: d } : x)), true);
  };

  const removeTask = (id: string) => {
    commit(tasks.filter((x) => x.id !== id));
  };

  const clearSchedule = () => {
    if (!tasks.length) return;
    setUndoTasks(tasks);
    commit([]);
    setNotice(strings.clearedLine);
  };

  const undoClear = () => {
    if (!undoTasks) return;
    commit(undoTasks);
    setUndoTasks(null);
    setNotice(null);
  };

  const loadExample = () => {
    if (tasks.length && touched) setUndoTasks(tasks);
    const ex = exampleWeek();
    setTasks(ex);
    setSample(true);
    setTouched(false);
    setSelected(null);
    setFormError(null);
    setNotice(null);
    saveState({ tasks: ex, clock24, example: true, seen: true });
  };

  const loadTemplate = (name: string, templateTasks: Task[]) => {
    if (tasks.length && touched) setUndoTasks(tasks);
    commit(templateTasks.map((t) => ({ ...t, id: `t-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}` })));
  };

  const savePlan = () => {
    const result = addSaved(fill(strings.planNameTemplate, { n: saved.length + 1 }), tasks);
    if (result === "full") {
      setSavedFull(true);
      setSavedNotice(null);
    } else {
      setSaved(result);
      setSavedFull(false);
      setSavedNotice(strings.planSaved);
    }
  };

  const toggleClock = () => {
    const next = !clock24;
    setClock24(next);
    saveState({ tasks, clock24: next, example: sample, seen: true });
  };

  const doExport = async (kind: "png" | "pdf") => {
    setExportError(null);
    setBusyExport(kind);
    try {
      if (kind === "png") await exportPng(tasks, clock24);
      else await exportPdf(tasks, clock24);
      track("export", { capability: "planner", operation: "tool-spec", format: kind });
      if (!sample) setExportsCount(bumpExports());
    } catch {
      setExportError(strings.exportFailed);
    } finally {
      setBusyExport(null);
    }
  };

  // ---- Grid geometry ----
  const conflicts = tasks.filter(t => view === "week" && (laneInfo.get(t.id)?.lanes ?? 1) > 1)
    .sort((a, b) => a.day - b.day || a.start - b.start);
  const conflictNumbers = new Map(conflicts.map((t, i) => [t.id, i + 1]));
  const cols = view === "week" ? 7 : 1;
  const gridColumns = view === "week" ? `${GUTTER}px repeat(7, minmax(0, 1fr))` : `${GUTTER}px minmax(0, 1fr)`;
  const gridRows = `${HEAD}px repeat(${ROWS}, ${ROW_H}px)`;
  const viewDays = view === "week" ? [0, 1, 2, 3, 4, 5, 6] : [day];
  const hours = Array.from({ length: ROWS }, (_, i) => DAY_START + i * 60);

  const blockStyle = (t: Task): CSSProperties => {
    const info = laneInfo.get(t.id) ?? { lane: 0, lanes: 1 };
    const dayIn = view === "week" ? t.day : 0;
    const leftF = (dayIn + info.lane / info.lanes) / cols;
    const widthF = 1 / (cols * info.lanes);
    const topF = (t.start - DAY_START) / SPAN;
    const heightF = t.dur / SPAN;
    return {
      left: `calc(${GUTTER}px + (100% - ${GUTTER}px) * ${leftF.toFixed(5)})`,
      width: `calc((100% - ${GUTTER}px) * ${widthF.toFixed(5)} - 4px)`,
      top: `calc(${HEAD}px + (100% - ${HEAD}px) * ${topF.toFixed(5)})`,
      height: `calc((100% - ${HEAD}px) * ${heightF.toFixed(5)} - 2px)`,
    };
  };

  const cellMinutes = (e: ReactMouseEvent<HTMLElement>): number => {
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    return DAY_START + Math.round((frac * SPAN) / 15) * 15;
  };

  const onCellDrop = (e: DragEvent<HTMLElement>, d: number) => {
    e.preventDefault();
    const id = dragId ?? e.dataTransfer.getData("text/plain");
    setOverCell(null);
    setDragId(null);
    if (id) place(id, d, cellMinutes(e));
  };

  const onCellClick = (e: ReactMouseEvent<HTMLElement>, d: number) => {
    if (!selected) return;
    place(selected, d, cellMinutes(e));
  };

  const onBlockKeyDown = (e: ReactKeyboardEvent<HTMLElement>, t: Task) => {
    if (e.key === "ArrowUp") { adjust(t.id, -15); e.preventDefault(); }
    else if (e.key === "ArrowDown") { adjust(t.id, 15); e.preventDefault(); }
    else if (e.key === "ArrowLeft") { shiftDay(t.id, -1); e.preventDefault(); }
    else if (e.key === "ArrowRight") { shiftDay(t.id, 1); e.preventDefault(); }
    else if (e.key === "Delete" || e.key === "Backspace") { removeTask(t.id); e.preventDefault(); }
    else if (e.key === "Escape") { setSelected(null); }
  };

  const state = formError || exportError ? "error" : touched && tasks.length > 0 ? "success" : "idle";
  const errorCode = formError ? "name_or_slot" : exportError ? "export_failed" : undefined;

  return (
    <section
      className="ss-tool"
      id="planner"
      aria-label={strings.toolLabel}
      data-shipsite-manual-tasks="true"
      data-capability="planner"
      data-operation="tool-spec"
      data-state={state}
      data-error={errorCode}
    >
      <div className="ss-tool-body">
        {/* ---- Form part ---- */}
        <div className="ss-tool-part">
          <div className="ss-field">
            <label className="ss-field-label" htmlFor="task-name">
              {strings.taskName}
            </label>
            <input
              id="task-name"
              name="task-name"
              data-tool-input="task"
              type="text"
              ref={nameRef}
              value={name}
              onFocus={(e) => {
                if (!firstNameFocus.current) return;
                firstNameFocus.current = false;
                e.currentTarget.select();
              }}
              placeholder={strings.taskNamePlaceholder}
              autoComplete="off"
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") addTask();
              }}
            />
          </div>
          <div className="ss-fields-pair">
            <div className="ss-field">
              <label className="ss-field-label" htmlFor="tbp-dur">
                Minutes
              </label>
              <input id="tbp-dur" type="number" min={15} max={600} data-tool-input="duration" value={dur || ""} onChange={e => setDur(Number(e.target.value))} />
            </div>
            <div className="ss-field">
              <label className="ss-field-label" htmlFor="block-color">
                {strings.colour}
              </label>
              <select id="block-color" name="block-color" data-tool-input="colour" value={colour === "pine" ? "green" : colour === "slate" ? "blue" : colour} onChange={(e) => setColour(e.target.value === "green" ? "pine" : e.target.value === "blue" ? "slate" : e.target.value as Colour)}>
                <option value="berry">Berry</option><option value="green">Green</option>
                <option value="blue">Blue</option><option value="ochre">Ochre</option>
              </select>
            </div>
          </div>
          <label className="ss-field-label">Start time
            <input type="text" placeholder="Auto (HH:MM)" data-tool-input="start" value={startTime} onChange={e => setStartTime(e.target.value)} />
          </label>
          <button type="button" className="ss-primary ss-tool-action" data-tool-action="primary" data-jtbd-action="add-task" onClick={addTask}>
            {strings.addTask}
          </button>
          {formError && (
            <p className="ss-hint error" role="alert">
              {formError}
            </p>
          )}
          <p className="ss-hint">{strings.addTaskHint}</p>

          {tasks.length > 0 && (
            <ul className="task-list" aria-label={strings.tasksTitle}>
              {tasks.map((t) => (
                <li key={t.id}>
                  <span className={`dot dot-${t.colour}`} aria-hidden="true" />
                  <span className="task-name">
                    <span className="task-title">{t.name}</span> · {formatDur(t.dur)}
                  </span>

                </li>
              ))}
            </ul>
          )}

          {/* ---- More options: everything the plan needs beyond the core loop ---- */}
          <details className="ss-tool-more">
            <summary>{strings.moreOptions}</summary>
            <button type="button" className="link-example" onClick={loadExample}>
              {strings.exampleWeek}
            </button>
            <label className="fold-check">
              <input type="checkbox" checked={clock24} onChange={toggleClock} />
              <span>{strings.clock24}</span>
            </label>
            <p className="fold-label">{strings.savedPlans}</p>
            <div className="fold-row">
              <button type="button" className="ss-secondary" onClick={savePlan}>
                {strings.savePlan}
              </button>
              {savedNotice && (
                <span className="fold-note ok" role="status">
                  {savedNotice}
                </span>
              )}
            </div>
            {savedFull ? (
              <p className="fold-note limit">
                {strings.planLimit} {strings.planLimitPro} <a href="/pricing/">{strings.planLimitCta}</a>
              </p>
            ) : (
              <p className="fold-note">{strings.planLimit}</p>
            )}
            {saved.length > 0 && (
              <ul className="saved-list" aria-label={strings.savedListLabel}>
                {saved.map((p) => (
                  <li key={p.id}>
                    <span className="saved-name">{p.name}</span>
                    <button type="button" className="ss-secondary" onClick={() => { if (tasks.length && touched) setUndoTasks(tasks); commit(p.tasks.map((t) => ({ ...t, id: `t-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}` }))); }}>
                      {strings.loadPlan}
                    </button>
                    <button type="button" className="task-remove" aria-label={`${strings.deletePlan}: ${p.name}`} onClick={() => setSaved(removeSaved(p.id))}>
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="fold-label">{strings.templatesLabel}</p>
            <div className="fold-row">
              {starterTemplates().map((t) => (
                <button key={t.name} type="button" className="chip" onClick={() => loadTemplate(t.name, t.tasks)}>
                  {t.name}
                </button>
              ))}
            </div>
            <p className="fold-note">{strings.reassurance}</p>
          </details>
        </div>

        {/* ---- Grid part: the result ---- */}
        <div className="ss-tool-part" data-tool-output>
          {sample && (
            <div className="sample-note" data-shipsite-sample>
              <span className="sample-badge">{strings.sampleBadge}</span>
              <p>{strings.sampleNote}</p>
            </div>
          )}
          <div className="grid-head">
            <select aria-label="View" data-tool-input="view" value={view} onChange={e => setView(e.target.value === "day" ? "day" : "week")}>
              <option value="week">Week</option><option value="day">Day</option>
            </select>
            <span className="grid-range">{view === "week" ? weekLabel : DAY_NAMES[day]}</span>
          </div>
          {view === "day" && (
            <div className="select-chips" role="group" aria-label={strings.viewLabel}>
              {DAY_NAMES.map((n, i) => (
                <button key={n} type="button" className="chip" aria-pressed={i === day} onClick={() => setDay(i)}>
                  {n}
                </button>
              ))}
            </div>
          )}
          {conflicts.length > 0 && (
            <div className="conflict-key">
              <strong>Overlapping blocks</strong>
              {conflicts.map(t => (
                <div key={t.id} data-selected={selected === t.id || undefined}>
                  <b>{conflictNumbers.get(t.id)}. {t.name}</b>{" "}
                  <span>{DAY_NAMES[t.day]} {formatClock(t.start, clock24)}–{formatClock(t.start + t.dur, clock24)}</span>
                </div>
              ))}
            </div>
          )}
          <div className={view === "week" ? "grid-scroll" : "grid-scroll day-wrap"}>
            <div
              className="week-grid"
              style={{ gridTemplateColumns: gridColumns, gridTemplateRows: gridRows }}
              role="group"
              aria-label={view === "week" ? strings.gridWeekLabel : strings.gridDayLabel}
            >
              {viewDays.map((d, ci) => (
                <span key={`day-${d}`} className="day" style={{ gridColumn: ci + 2 }}>
                  {DAY_NAMES[d]}
                </span>
              ))}
              {hours.map((h, i) => (
                <span key={`time-${h}`} className="time" style={{ gridRow: i + 2 }}>
                  {formatClock(h, clock24)}
                </span>
              ))}
              <div className="cell first-col" style={{ gridColumn: 1, gridRow: `2 / ${ROWS + 2}` }} aria-hidden="true" />
              {viewDays.map((d) => (
                <div
                  key={`cell-${d}`}
                  className={`cell${view === "week" && d >= 5 ? " weekend" : ""}`}
                  style={{ gridColumn: viewDays.indexOf(d) + 2, gridRow: `2 / ${ROWS + 2}` }}
                  aria-hidden="true"
                  data-over={overCell === d || undefined}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    setOverCell(d);
                  }}
                  onDragLeave={() => setOverCell((cur) => (cur === d ? null : cur))}
                  onDrop={(e) => onCellDrop(e, d)}
                  onClick={(e) => onCellClick(e, d)}
                />
              ))}
              {tasks.length === 0 && (
                <div className="empty-grid" aria-hidden="true">
                  {strings.emptyGrid}
                </div>
              )}
              {tasks
                .filter((t) => (view === "week" ? true : t.day === day))
                .map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    data-block={t.id}
                    className={`block block-${t.colour}${t.dur < 60 ? " block-compact" : ""}`}
                    style={blockStyle(t)}
                    draggable
                    data-selected={selected === t.id || undefined}
                    aria-pressed={selected === t.id}
                    aria-label={`${t.name}, ${DAY_NAMES[t.day]} ${formatClock(t.start, clock24)}–${formatClock(t.start + t.dur, clock24)}, ${formatDur(t.dur)}`}
                    onDragStart={(e) => {
                      setDragId(t.id);
                      e.dataTransfer.setData("text/plain", t.id);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    onDragEnd={() => {
                      setDragId(null);
                      setOverCell(null);
                    }}
                    onClick={() => setSelected((cur) => (cur === t.id ? null : t.id))}
                    onKeyDown={(e) => onBlockKeyDown(e, t)}
                  >
                    {conflictNumbers.has(t.id) && <span className="conflict-number">{conflictNumbers.get(t.id)}</span>}
                    <span className="b-name">{t.name}</span>
                    <span className="b-time">
                      {formatClock(t.start, clock24)}–{formatClock(t.start + t.dur, clock24)}
                    </span>
                  </button>
                ))}
              {hours.slice(1).map((h, i) => (
                <span
                  key={`hourline-${h}`}
                  className="hourline"
                  aria-hidden="true"
                  style={{ gridRow: i + 3 }}
                />
              ))}
            </div>
          </div>
          {selected && (
            <div className="select-chips" role="group" aria-label={strings.selectHint}>
              <p className="ss-hint chips-hint">{strings.selectHint}</p>
              <button type="button" className="chip" onClick={() => adjust(selected, -15)}>
                {strings.chipSmaller}
              </button>
              <button type="button" className="chip" onClick={() => adjust(selected, 15)}>
                {strings.chipLonger}
              </button>
              <button type="button" className="chip" onClick={() => shiftDay(selected, -1)}>
                {strings.chipEarlier}
              </button>
              <button type="button" className="chip" onClick={() => shiftDay(selected, 1)}>
                {strings.chipLater}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ---- Export row ---- */}
      <div className="export-row">
        <button type="button" className="ss-secondary" aria-busy={busyExport === "png"} disabled={busyExport !== null} onClick={() => doExport("png")}>
          Export image (PNG)
        </button>
        <button type="button" className="ss-secondary" aria-busy={busyExport === "pdf"} disabled={busyExport !== null} onClick={() => doExport("pdf")}>
          {strings.exportPdf}
        </button>
        <button type="button" className="ss-secondary" onClick={() => printPlanner()}>
          {strings.print}
        </button>
        <button type="button" className="ss-secondary" onClick={clearSchedule}>
          {strings.clearSchedule}
        </button>
        {undoTasks && (
          <button type="button" className="ss-secondary" onClick={undoClear}>
            {strings.undo}
          </button>
        )}
        {notice && (
          <p className="ss-hint ok" role="status">
            {notice}
          </p>
        )}
        {exportError && (
          <p className="ss-hint error" role="alert">
            {exportError}
          </p>
        )}
        <span className="export-note">{strings.exportNote}</span>
        {exportsCount > 0 && <span className="export-count">{fill(strings.exportCountLine, { n: exportsCount })}</span>}
      </div>
    </section>
  );
}
