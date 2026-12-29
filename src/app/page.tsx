"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  ArrowDown, BarChart3, Check, ChevronDown, Clock3,
  Layers3, RotateCw, Settings2, Sparkles, Timer, Trash2, X,
} from "lucide-react";
import { average, deviation, formatTime, inspectionAnalysis, solveStatistics, type Solve } from "@/lib/stats";
import { analysisLayouts, type AnalysisLayout } from "@/lib/eventAnalysis";
import type { SolveTags } from "@/lib/solveTags";
import { canRecordPhase, timerKeyTransition, type TimerStatus } from "@/lib/timerKeyboard";
import EventAnalysis from "./EventAnalysis";
import { SolveTagsEditor } from "./TagInsights";

type EventId = "333" | "444" | "skewb";
type Settings = { phases: number; inspection: boolean; inspectionSeconds: number; eventLayouts: { "333": boolean; skewb: boolean } };
type TagSaveNotice = { solveId: string; kind: "success" | "error" };

const events: { id: EventId; label: string; short: string }[] = [
  { id: "333", label: "3×3 Cube", short: "3×3" },
  { id: "444", label: "4×4 Cube", short: "4×4" },
  { id: "skewb", label: "Skewb", short: "Skewb" },
];
const defaults: Settings = { phases: 1, inspection: false, inspectionSeconds: 15, eventLayouts: { "333": false, skewb: false } };
const storageKey = "cubicle-timer-v1";
const storageSaveError = "Could not save your data. Check your browser storage settings.";

function CubeMark() {
  return <svg viewBox="0 0 36 40" fill="none" aria-hidden="true"><path d="M18 2 33 10.4v18L18 37 3 28.4v-18L18 2Z" fill="#7955e8" stroke="#7955e8" strokeWidth="2" strokeLinejoin="round"/><path d="m3.7 10.7 14.3 8 14.3-8M18 18.7V36M10.8 6.1 25 14.7M25.2 6.1 11 14.7M10.5 14.7v17.6M25.5 14.7v17.6M3.5 19.5l14.5 8 14.5-8" stroke="white" strokeOpacity=".8" strokeWidth="1.25"/></svg>;
}

function StatisticsTable({ values }: { values: number[] }) {
  return <table className="stats-table">
    <thead><tr><th scope="col">STATISTIC</th><th scope="col">TIME</th></tr></thead>
    <tbody>{solveStatistics(values).map((stat) => <tr key={stat.label}><th scope="row">{stat.label}</th><td>{stat.value === null ? "—" : `${formatTime(stat.value)} s`}</td></tr>)}</tbody>
  </table>;
}

function TagSaveToast({ notice }: { notice: TagSaveNotice }) {
  return <div className={`tag-save-toast ${notice.kind}`} role={notice.kind === "error" ? "alert" : "status"}>
    {notice.kind === "success" ? "Tags saved" : "Could not save tags. Check your browser storage."}
  </div>;
}

function DetailsDialog({ title, onClose, returnFocus, children }: { title: string; onClose: () => void; returnFocus: RefObject<HTMLElement | null>; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const trigger = returnFocus.current;
    element.showModal();
    return () => { element.close(); trigger?.focus(); };
  }, [returnFocus]);

  return <dialog ref={dialog} className="modal details-modal" aria-labelledby="details-title" onCancel={(e) => { e.preventDefault(); onClose(); }} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); } }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="modal-heading"><div><div className="eyebrow muted">A CLOSER LOOK</div><h2 id="details-title">{title}</h2></div><button className="icon-button" aria-label="Close details" onClick={onClose} autoFocus><X size={19}/></button></div>
    {children}
  </dialog>;
}

function ScramblePicture({ solve }: { solve: Solve }) {
  const container = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let player: HTMLElement | undefined;
    import("cubing/twisty").then(({ TwistyPlayer }) => {
      if (!active || !container.current) return;
      const puzzle = solve.event === "333" ? "3x3x3" : solve.event === "444" ? "4x4x4" : "skewb";
      const twisty = new TwistyPlayer({ puzzle, alg: solve.scramble, visualization: "2D", controlPanel: "none", background: "none" });
      twisty.timestamp = "end";
      twisty.setAttribute("aria-label", "Scrambled puzzle");
      player = twisty;
      container.current.appendChild(twisty);
    }).catch((error: unknown) => {
      console.error("Could not display the scramble picture:", error);
      if (active) setFailed(true);
    });
    return () => { active = false; player?.remove(); };
  }, [solve]);

  return failed ? <p className="picture-error" role="status">Could not display the scramble picture.</p> : <div className="scramble-picture" ref={container} />;
}

export default function Home() {
  const [event, setEvent] = useState<EventId>("333");
  const [solves, setSolves] = useState<Solve[]>([]);
  const [settings, setSettings] = useState<Settings>(defaults);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<TimerStatus>("idle");
  const [elapsed, setElapsed] = useState(0);
  const [inspectionLeft, setInspectionLeft] = useState(15);
  const [splits, setSplits] = useState<number[]>([]);
  const [finishedPhases, setFinishedPhases] = useState<number[] | null>(null);
  const [scramble, setScramble] = useState("");
  const [scrambleFailed, setScrambleFailed] = useState(false);
  const [scrambleVersion, setScrambleVersion] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selectedSolve, setSelectedSolve] = useState<Solve | null>(null);
  const [selectedPhase, setSelectedPhase] = useState<number | null>(null);
  const [inspectionInsightsOpen, setInspectionInsightsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [tagSaveNotice, setTagSaveNotice] = useState<TagSaveNotice | null>(null);
  const started = useRef(0);
  const lastPhaseTime = useRef<number | null>(null);
  const inspectionStarted = useRef(0);
  const inspectionTime = useRef<number | null>(null);
  const inspectionLimit = useRef<number | null>(null);
  const storageBlocked = useRef(false);
  const pendingTagSave = useRef<{ solveId: string; tags: SolveTags } | null>(null);
  const timerArea = useRef<HTMLDivElement>(null);
  const startKeyArmed = useRef(false);
  const detailsTrigger = useRef<HTMLElement | null>(null);

  /* Browser storage is only available after hydration. */
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const data = JSON.parse(saved);
        if (Array.isArray(data.solves)) setSolves(data.solves.filter((solve: Solve) =>
          solve && typeof solve.id === "string" && events.some((item) => item.id === solve.event) &&
          typeof solve.time === "number" && Number.isFinite(solve.time) && solve.time >= 0 &&
          typeof solve.date === "number" && Number.isFinite(solve.date) && typeof solve.scramble === "string" &&
          Array.isArray(solve.phases) && solve.phases.length > 0 &&
          solve.phases.every((phase: number) => typeof phase === "number" && Number.isFinite(phase) && phase >= 0)));
        if (data.settings) {
          setSettings({
            phases: Number.isInteger(data.settings.phases) ? Math.min(10, Math.max(1, data.settings.phases)) : 1,
            inspection: data.settings.inspection === true,
            inspectionSeconds: Number.isFinite(data.settings.inspectionSeconds) ? Math.min(60, Math.max(1, Math.round(data.settings.inspectionSeconds))) : 15,
            eventLayouts: { "333": data.settings.eventLayouts?.["333"] === true, skewb: data.settings.eventLayouts?.skewb === true },
          });
        }
        if (events.some((item) => item.id === data.event)) setEvent(data.event);
      }
    } catch {
      storageBlocked.current = true;
      setError("Could not read saved data. Your browser storage may be unavailable.");
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded || storageBlocked.current) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ solves, settings, event }));
      setError((previous) => previous === storageSaveError ? "" : previous);
      const pending = pendingTagSave.current;
      if (pending) {
        const savedSolve = solves.find((solve) => solve.id === pending.solveId);
        if (savedSolve?.tags === pending.tags) {
          pendingTagSave.current = null;
          setTagSaveNotice({ solveId: pending.solveId, kind: "success" });
        } else if (!savedSolve) {
          pendingTagSave.current = null;
        }
      }
    } catch {
      if (pendingTagSave.current) {
        setTagSaveNotice({ solveId: pendingTagSave.current.solveId, kind: "error" });
        pendingTagSave.current = null;
      }
      setError(storageSaveError);
    }
  }, [solves, settings, event, loaded]);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (tagSaveNotice?.kind !== "success") return;
    const timeout = window.setTimeout(() => setTagSaveNotice(null), 3000);
    return () => window.clearTimeout(timeout);
  }, [tagSaveNotice]);

  useEffect(() => {
    let active = true;
    fetch(`/api/scramble?event=${event}`, { cache: "no-store" })
      .then((response) => {
        if (!response.ok) throw new Error("Scramble request failed");
        return response.json() as Promise<{ scramble: string }>;
      })
      .then((result) => { if (active) { setScramble(result.scramble); setScrambleFailed(false); } })
      .catch(() => { if (active) { setScramble(""); setScrambleFailed(true); } });
    return () => { active = false; };
  }, [event, scrambleVersion]);

  useEffect(() => {
    if (status === "idle") return;
    const interval = window.setInterval(() => {
      if (status === "running") setElapsed(performance.now() - started.current);
      else setInspectionLeft(settings.inspectionSeconds - (performance.now() - inspectionStarted.current) / 1000);
    }, 30);
    return () => window.clearInterval(interval);
  }, [status, settings.inspectionSeconds]);

  const eventLayout: AnalysisLayout | undefined = event === "333" ? "333-cfop" : event === "skewb" ? "skewb-layers" : undefined;
  const recordingLayout = eventLayout && event !== "444" && settings.eventLayouts[event] && settings.phases === analysisLayouts[eventLayout].phases.length ? eventLayout : undefined;

  const advance = useCallback(() => {
    if (settingsOpen || selectedSolve || selectedPhase !== null || inspectionInsightsOpen) return;
    const now = performance.now();
    if (status === "idle") {
      if (!scramble) return;
      setSplits([]);
      setFinishedPhases(null);
      setElapsed(0);
      lastPhaseTime.current = null;
      inspectionTime.current = null;
      inspectionLimit.current = null;
      if (settings.inspection) {
        inspectionStarted.current = now;
        inspectionLimit.current = settings.inspectionSeconds * 1000;
        setInspectionLeft(settings.inspectionSeconds);
        setStatus("inspection");
      } else {
        started.current = now;
        setStatus("running");
      }
    } else if (status === "inspection") {
      inspectionTime.current = now - inspectionStarted.current;
      started.current = now;
      setStatus("running");
    } else {
      if (!canRecordPhase(lastPhaseTime.current, now)) return;
      const time = now - started.current;
      if (splits.length < settings.phases - 1) {
        lastPhaseTime.current = now;
        setSplits([...splits, time]);
        setElapsed(time);
      } else {
        const boundaries = [0, ...splits, time];
        const phases = boundaries.slice(1).map((value, index) => value - boundaries[index]);
        const recordedInspectionTime = inspectionTime.current;
        const recordedInspectionLimit = inspectionLimit.current;
        const tags: SolveTags | undefined = event === "skewb" ? { ll_fault: "none" } : undefined;
        setSolves((previous) => [{ id: crypto.randomUUID(), event, time, inspectionTime: recordedInspectionTime, inspectionLimit: recordedInspectionLimit, analysisLayout: recordingLayout, tags, phases, scramble, date: Date.now() }, ...previous]);
        setFinishedPhases(phases);
        setElapsed(time);
        setStatus("idle");
        setScramble("");
        setScrambleVersion((version) => version + 1);
      }
    }
  }, [event, scramble, settings, settingsOpen, selectedSolve, selectedPhase, inspectionInsightsOpen, recordingLayout, splits, status]);

  const cancelTimer = useCallback(() => {
    startKeyArmed.current = false;
    lastPhaseTime.current = null;
    inspectionTime.current = null;
    inspectionLimit.current = null;
    setStatus("idle");
    setElapsed(0);
    setSplits([]);
    setFinishedPhases(null);
  }, []);

  useEffect(() => {
    const isControl = (target: EventTarget | null) =>
      target instanceof HTMLInputElement || target instanceof HTMLSelectElement ||
      target instanceof HTMLButtonElement || target instanceof HTMLTextAreaElement ||
      (target instanceof HTMLElement && target.isContentEditable);

    const handleKey = (e: KeyboardEvent) => {
      const transition = timerKeyTransition(startKeyArmed.current, {
        type: e.type === "keydown" ? "keydown" : "keyup",
        code: e.code,
        repeat: e.repeat,
        modified: e.ctrlKey || e.altKey || e.metaKey,
        isControl: isControl(e.target),
      }, { status, settingsOpen: settingsOpen || !!selectedSolve || selectedPhase !== null || inspectionInsightsOpen, scrambleReady: !!scramble });
      startKeyArmed.current = transition.armed;
      if (transition.preventDefault) e.preventDefault();
      if (transition.cancel) cancelTimer();
      if (transition.advance) advance();
    };

    const blur = () => { startKeyArmed.current = false; };
    window.addEventListener("keydown", handleKey);
    window.addEventListener("keyup", handleKey);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("keyup", handleKey);
      window.removeEventListener("blur", blur);
    };
  }, [advance, cancelTimer, scramble, settingsOpen, selectedSolve, selectedPhase, inspectionInsightsOpen, status]);

  const current = useMemo(() => solves.filter((solve) => solve.event === event), [solves, event]);
  const times = current.map((solve) => solve.time);
  const phaseSolves = current.filter((solve) => solve.phases.length === settings.phases);
  const inspectionStats = useMemo(() => inspectionAnalysis(current, settings.phases), [current, settings.phases]);
  const phaseStats = Array.from({ length: settings.phases }, (_, index) => {
    const values = phaseSolves.map((solve) => solve.phases[index]);
    return { mean: average(values), deviation: deviation(values), percent: average(phaseSolves.map((solve) => solve.time > 0 ? solve.phases[index] / solve.time * 100 : 0)) };
  });
  const maxTime = times.reduce((max, time) => Math.max(max, time), 1);
  const low = times.length ? times.reduce((min, time) => Math.min(min, time), Infinity) : 0;
  const range = Math.max(maxTime - low, 1000);
  const buckets = Array.from({ length: 10 }, () => 0);
  times.forEach((time) => { buckets[Math.min(9, Math.floor((time - low) / range * 10))]++; });
  const maxBucket = Math.max(...buckets, 1);
  const bucketSize = range / 10;
  const distributionBuckets = buckets.map((count, index) => ({
    count,
    start: low + index * bucketSize,
    end: low + (index + 1) * bucketSize,
  }));
  const peakBucket = distributionBuckets.reduce((peak, bucket, index) =>
    bucket.count > distributionBuckets[peak].count ? index : peak, 0);
  const meanTime = average(times);
  const selectedEvent = events.find((item) => item.id === event)!;
  const latest = current[0];
  const timerHint = status === "inspection" ? "Inspection in progress" : status === "running" ? `Phase ${splits.length + 1} of ${settings.phases}` : "Ready when you are";
  const focusTimer = () => timerArea.current?.focus({ preventScroll: true });
  const closeSettings = () => { setSettingsOpen(false); focusTimer(); };
  const updateSolveTags = (id: string, tags: SolveTags) => {
    setTagSaveNotice(storageBlocked.current ? { solveId: id, kind: "error" } : null);
    pendingTagSave.current = storageBlocked.current ? null : { solveId: id, tags };
    setSolves((previous) => previous.map((solve) => solve.id === id ? { ...solve, tags } : solve));
    setSelectedSolve((previous) => previous?.id === id ? { ...previous, tags } : previous);
  };
  const deleteSolve = (id: string) => {
    setSolves((previous) => previous.filter((solve) => solve.id !== id));
    if (status === "idle" && latest?.id === id) {
      setElapsed(0);
      setSplits([]);
      setFinishedPhases(null);
    }
  };
  const restartSession = () => {
    if (!window.confirm(`Restart the ${selectedEvent.label} session? This permanently deletes its ${current.length} saved ${current.length === 1 ? "solve" : "solves"}. Other events are not affected.`)) { focusTimer(); return; }
    setSolves((previous) => previous.filter((solve) => solve.event !== event));
    setElapsed(0);
    setSplits([]);
    setFinishedPhases(null);
    setScramble("");
    setScrambleFailed(false);
    setScrambleVersion((version) => version + 1);
    focusTimer();
  };

  return (
    <div className="app-shell">
      <main className="main" id="timer">
        <header className="topbar"><div className="brand"><div className="brand-icon"><CubeMark /></div><div><strong>cubicle<span>.</span></strong><small>YOUR SOLVE SPACE</small></div></div><div className="top-actions"><span className="saved"><span /> Saved locally</span><button className="icon-button" aria-label="Open settings" disabled={status !== "idle"} onClick={() => setSettingsOpen(true)}><Settings2 size={18}/></button></div></header>
        <div className="content">
          <div className="page-heading"><div><div className="eyebrow"><span /> YOUR PRACTICE SPACE</div><h1>Let&apos;s get solving<span>.</span></h1><p>A little better, one solve at a time.</p></div><div className="heading-actions"><div className="event-control"><label htmlFor="event">CURRENT EVENT</label><div className="select-wrap"><select id="event" value={event} disabled={status !== "idle"} onChange={(e) => { setEvent(e.target.value as EventId); setScramble(""); setScrambleFailed(false); setElapsed(0); setSplits([]); setFinishedPhases(null); focusTimer(); }}><option value="333">3×3 Cube</option><option value="444">4×4 Cube</option><option value="skewb">Skewb</option></select><ChevronDown size={16}/></div></div><button className="outline-button restart-button" disabled={!loaded || status !== "idle"} onClick={restartSession}><RotateCw size={15}/> Restart session</button></div></div>

          {error && <div className="error" role="alert">{error}<button onClick={() => setError("")} aria-label="Dismiss error"><X size={15}/></button></div>}
          {scrambleFailed && <div className="error" role="alert">Could not generate a scramble. Check that the app server is running, then try a new scramble.</div>}
          <div className="dashboard" onClickCapture={(e) => {
            if (e.target instanceof Element) {
              const trigger = e.target.closest<HTMLElement>(".solve-detail-button");
              if (trigger) detailsTrigger.current = trigger;
            }
          }}>
          <div className="dashboard-column timer-column">
          <div className="column-heading"><div className="eyebrow muted">YOUR PRACTICE</div><h2>Timer</h2><p>{selectedEvent.short} session</p></div>
          <div className={event === "skewb" && latest ? "timer-with-tags" : undefined}>
          <section className="timer-card">
            <div className="card-top"><div className="card-label"><span className="purple-icon"><Sparkles size={15}/></span> SCRAMBLE <span className="event-pill">{selectedEvent.short}</span></div><div className="scramble-actions"><button title="Copy scramble" aria-label={copied ? "Copied scramble" : "Copy scramble"} disabled={!scramble} onClick={async () => { try { await navigator.clipboard.writeText(scramble); setCopied(true); window.setTimeout(() => setCopied(false), 1600); } catch { setError("Could not copy the scramble."); } focusTimer(); }}>{copied ? <Check size={16}/> : <span className="copy-icon">⧉</span>} <span>{copied ? "Copied" : "Copy"}</span></button><button title="New scramble" aria-label="New scramble" disabled={status !== "idle"} onClick={() => { setScramble(""); setScrambleFailed(false); setScrambleVersion((v) => v + 1); focusTimer(); }}><RotateCw size={15}/><span>New scramble</span></button></div></div>
            <div className="scramble">{scramble || (scrambleFailed ? "Scramble unavailable." : "Generating scramble...")}</div>
            <div className="timer-divider" />
            <div className="timer-area" ref={timerArea} tabIndex={-1} aria-label="Timer"><div className="timer-status"><span className={status === "running" ? "running-dot" : ""} /> {timerHint}</div><div className={`timer-display ${status !== "idle" ? "timing" : ""}`}>{status === "inspection" ? `${inspectionLeft < 0 ? "+" : ""}${Math.ceil(Math.abs(inspectionLeft))}` : formatTime(elapsed)}</div><div className="timer-controls"><button className="timer-action" disabled={status === "idle" && !scramble} onClick={advance}>{status === "idle" ? (settings.inspection ? "Start inspection" : "Start solve") : status === "inspection" ? "Start solve" : splits.length < settings.phases - 1 ? "Record phase" : "Finish solve"}</button>{status === "idle" ? <button type="button" className="timer-delete" aria-label="Delete latest solve" title="Delete latest solve" disabled={!latest} onClick={() => { if (latest) deleteSolve(latest.id); focusTimer(); }}><Trash2 size={17}/></button> : <button className="timer-cancel" onClick={cancelTimer}>Cancel</button>}</div><div className="timer-instruction">Keyboard: <span className="key">{status === "running" ? "any key" : "space"}</span> {status === "inspection" ? "release to start your solve" : status === "running" ? (splits.length < settings.phases - 1 ? "to record the next phase" : "to finish your solve") : scramble ? "release to start" : "when a scramble is ready"}{status !== "idle" && <> · <span className="key">esc</span> to cancel</>}</div></div>

          <section className="live-phases" aria-label="Solve phases">
            <div className="panel-heading"><div><div className="eyebrow muted">SOLVE BREAKDOWN</div><h3>{status === "running" ? "Current solve" : finishedPhases ? "Last solve" : "Solve phases"}</h3></div><span className="subtle-icon"><Layers3 size={19}/></span></div>
            <p className="panel-description">Phase times are shown individually, not cumulatively.</p>
            <ol className="live-phase-list">
              {Array.from({ length: settings.phases }, (_, index) => {
                const isCurrent = status === "running" && index === splits.length;
                const complete = finishedPhases !== null || (status === "running" && index < splits.length);
                const time = finishedPhases?.[index] ?? (complete ? splits[index] - (splits[index - 1] ?? 0) : isCurrent ? Math.max(0, elapsed - (splits[index - 1] ?? 0)) : null);
                return <li className={`live-phase${isCurrent ? " current" : ""}${complete ? " complete" : ""}`} key={index} aria-current={isCurrent ? "step" : undefined}><span className="live-phase-number">{complete ? <Check size={14}/> : index + 1}</span><span className="live-phase-name">{recordingLayout ? analysisLayouts[recordingLayout].phases[index] : `Phase ${index + 1}`}<small>{isCurrent ? "Current phase" : complete ? "Completed" : "Upcoming"}</small></span><strong>{time === null || time === undefined ? "—" : formatTime(time)}</strong></li>;
              })}
            </ol>
          </section>
          <div className="timer-bottom"><span><span className="online-dot" /> {settings.inspection ? `${settings.inspectionSeconds}s inspection` : "Inspection off"}</span><button onClick={() => setSettingsOpen(true)} disabled={status !== "idle"}><Layers3 size={14}/> {settings.phases} {settings.phases === 1 ? "phase" : "phases"} <Settings2 size={13}/></button></div>
          </section>
          {event === "skewb" && latest && <aside className="panel quick-tags-panel" aria-label="Latest solve tags">
            <div className="eyebrow muted">LATEST SOLVE · {formatTime(latest.time)} s</div>
            <fieldset disabled={status !== "idle"}><SolveTagsEditor solve={latest} onChange={(tags) => updateSolveTags(latest.id, tags)} /></fieldset>
            {status !== "idle" && <p className="quick-tags-note">Tags can be edited between solves.</p>}
            <button type="button" className="outline-button" disabled={status !== "idle"} onClick={focusTimer}>Done tagging</button>
            {!selectedSolve && tagSaveNotice?.solveId === latest.id && <TagSaveToast notice={tagSaveNotice} />}
          </aside>}
          </div>
          </div>

          <div className="dashboard-column statistics-column">
          <div className="section-title" id="statistics"><div><div className="eyebrow muted">THE BIG PICTURE</div><h2>Your statistics <span className="count-pill">{current.length} solves</span></h2><p>A snapshot of how you&apos;re doing.</p></div></div>
          <div className="panel stats-panel"><StatisticsTable values={times} /></div>
          <section className="panel recent-panel"><div className="panel-heading"><div><div className="eyebrow muted">KEEPING TRACK</div><h3>Recent solves <span className="count-pill">{current.length}</span></h3></div><span className="subtle-icon"><Clock3 size={19}/></span></div><div className="table-head"><span>#</span><span>TIME</span><span>PHASES</span><span></span></div>{current.length === 0 ? <div className="empty"><div className="empty-icon"><Timer size={22}/></div><strong>No solves yet</strong><p>Your times will appear here after your first solve.</p></div> : <div className="solve-list">{current.map((solve, index) => <div className="solve-row" key={solve.id}><span>{current.length - index}</span><button className="solve-detail-button" disabled={status !== "idle"} aria-label={`View solve ${current.length - index}, ${formatTime(solve.time)} seconds`} onClick={() => { startKeyArmed.current = false; setSelectedSolve(solve); }}>{formatTime(solve.time)}</button><span>{solve.phases.length} {solve.phases.length === 1 ? "phase" : "phases"}</span><button aria-label={`Delete solve ${current.length - index}`} onClick={() => deleteSolve(solve.id)}><Trash2 size={15}/></button></div>)}</div>}<div className="panel-foot">{latest ? `Latest solve · ${new Date(latest.date).toLocaleDateString()}` : "Your solve history lives here"} <ArrowDown size={14}/></div></section>
          </div>
          </div>

          <div className="insights-grid">
          <section className="session-insights" aria-labelledby="session-insights-heading">
          <div className="column-heading"><div className="eyebrow muted">YOUR SESSION</div><h2 id="session-insights-heading">Session insights</h2><p>Explore your inspection and solve times.</p></div>
          <button type="button" className="outline-button inspection-insights-button" disabled={status !== "idle"} onClick={(e) => { detailsTrigger.current = e.currentTarget; startKeyArmed.current = false; setInspectionInsightsOpen(true); }}><BarChart3 size={15}/> Inspection insights</button>
            <section className="panel distribution"><div className="panel-heading"><div><div className="eyebrow muted">FIND YOUR RHYTHM</div><h3>Time distribution</h3></div><span className="subtle-icon"><BarChart3 size={19}/></span></div><p className="panel-description">See where your solves tend to land, with a count for every time range.</p>{times.length ? <><div className="distribution-summary"><div><span>FASTEST</span><strong>{formatTime(low)} s</strong></div><div><span>MOST COMMON</span><strong>{formatTime(distributionBuckets[peakBucket].start)}–{formatTime(distributionBuckets[peakBucket].end)} s</strong></div><div><span>SLOWEST</span><strong>{formatTime(maxTime)} s</strong></div></div><div className="chart" role="img" aria-label={`Time distribution from ${formatTime(low)} seconds to ${formatTime(maxTime)} seconds`}>{distributionBuckets.map((bucket, index) => <div className="bar-column" key={index}><span className={`bar-count${bucket.count ? " visible" : ""}`}>{bucket.count || ""}</span><div className="bar" title={`${bucket.count} ${bucket.count === 1 ? "solve" : "solves"}: ${formatTime(bucket.start)}–${formatTime(bucket.end)} s`} style={{ height: `${bucket.count / maxBucket * 100}%` }} /></div>)}</div><div className="chart-labels"><span>Fastest · {formatTime(low)} s</span><span>Mean · {meanTime === null ? "—" : `${formatTime(meanTime)} s`}</span><span>Slowest · {formatTime(maxTime)} s</span></div><div className="distribution-ranges" aria-label="Distribution ranges">{distributionBuckets.map((bucket, index) => <span key={index} title={`${bucket.count} ${bucket.count === 1 ? "solve" : "solves"} in ${formatTime(bucket.start)}–${formatTime(bucket.end)} s`}>{formatTime(bucket.start)}–{formatTime(bucket.end)} s: <strong>{bucket.count}</strong></span>)}</div></> : <><div className="chart"><div className="chart-empty">Your distribution will appear here</div></div><div className="chart-labels"><span>—</span><span>SOLVE TIME</span><span>—</span></div></>}<div className="panel-foot">Based on {times.length} {times.length === 1 ? "solve" : "solves"} <span className="legend"><i/> Solve count</span></div></section>
          </section>
          <section className="phase-analysis" aria-labelledby="phase-analysis-heading">
            <div className="column-heading"><div className="eyebrow muted">BREAK IT DOWN</div><h2 id="phase-analysis-heading">Phase analysis</h2><p>Understand where your time goes.</p></div>
            <section className="panel phase-panel" id="phases"><div className="panel-heading"><div><h3>Phase insights</h3><p className="panel-description">Compare your phase performance.</p></div><button className="outline-button" disabled={status !== "idle"} onClick={() => setSettingsOpen(true)}><Settings2 size={15}/> Configure</button></div><div className="phase-summary"><span><span className="online-dot"/> {settings.phases} {settings.phases === 1 ? "phase" : "phases"} configured</span><span>Based on {phaseSolves.length} matching {phaseSolves.length === 1 ? "solve" : "solves"}</span></div><div className="phase-table"><div className="phase-row phase-head"><span>PHASE</span><span>AVG. SHARE</span><span>MEAN</span><span>STD. DEV.</span></div>{phaseStats.map((phase, index) => <button type="button" className="phase-row phase-detail-button" key={index} disabled={status !== "idle"} aria-label={`View phase ${index + 1} statistics`} onClick={(e) => { detailsTrigger.current = e.currentTarget; startKeyArmed.current = false; setSelectedPhase(index); }}><span><i className={`phase-dot phase-${index % 4}`}/> Phase {index + 1}</span><span>{phase.percent === null ? "—" : `${phase.percent.toFixed(1)}%`}</span><span>{phase.mean === null ? "—" : `${formatTime(phase.mean)} s`}</span><span>{phase.deviation === null ? "—" : `${formatTime(phase.deviation)} s`}</span></button>)}</div></section>
          </section>
          </div>
          {eventLayout && <EventAnalysis solves={current} layout={eventLayout} disabled={status !== "idle"} onConfigure={() => setSettingsOpen(true)} />}
          <footer>Made for the moments between scrambles. <span>Keep turning ✳</span></footer>
        </div>
      </main>
      {selectedSolve && <DetailsDialog title="Solve details" returnFocus={detailsTrigger} onClose={() => setSelectedSolve(null)}>
        <p className="details-subtitle">{events.find((item) => item.id === selectedSolve.event)?.label} · {new Date(selectedSolve.date).toLocaleString()}</p>
        <div className="details-time">{formatTime(selectedSolve.time)} <small>s</small></div>
        <h3 className="details-label">Inspection time</h3><p>{typeof selectedSolve.inspectionTime === "number" && Number.isFinite(selectedSolve.inspectionTime) && selectedSolve.inspectionTime >= 0 ? `${formatTime(selectedSolve.inspectionTime)} s` : selectedSolve.inspectionTime === null ? "Inspection off" : "Not recorded"}</p>
        {selectedSolve.event === "skewb" && <SolveTagsEditor solve={selectedSolve} onChange={(tags) => updateSolveTags(selectedSolve.id, tags)} />}
        {tagSaveNotice?.solveId === selectedSolve.id && <TagSaveToast notice={tagSaveNotice} />}
        <h3 className="details-label">Scramble</h3><p className="details-scramble">{selectedSolve.scramble || "Scramble unavailable."}</p>
        {selectedSolve.scramble && <ScramblePicture solve={selectedSolve} />}
        <h3 className="details-label">Phase times</h3><ol className="details-phases">{selectedSolve.phases.map((phase, index) => <li key={index}><span>{selectedSolve.analysisLayout && analysisLayouts[selectedSolve.analysisLayout]?.event === selectedSolve.event && analysisLayouts[selectedSolve.analysisLayout].phases.length === selectedSolve.phases.length ? analysisLayouts[selectedSolve.analysisLayout].phases[index] : `Phase ${index + 1}`}</span><strong>{formatTime(phase)} s</strong></li>)}</ol>
      </DetailsDialog>}
      {selectedPhase !== null && <DetailsDialog title={`Phase ${selectedPhase + 1} statistics`} returnFocus={detailsTrigger} onClose={() => setSelectedPhase(null)}>
        <p className="details-subtitle">Based on {phaseSolves.length} {phaseSolves.length === 1 ? "solve" : "solves"} with {settings.phases} {settings.phases === 1 ? "phase" : "phases"}.</p>
        <StatisticsTable values={phaseSolves.map((solve) => solve.phases[selectedPhase])} />
      </DetailsDialog>}
      {inspectionInsightsOpen && <DetailsDialog title="Inspection insights" returnFocus={detailsTrigger} onClose={() => setInspectionInsightsOpen(false)}>
        <p className="details-subtitle">{selectedEvent.label} · {inspectionStats.inspectedCount} {inspectionStats.inspectedCount === 1 ? "solve" : "solves"} with recorded inspection.</p>
        <h3 className="details-label">Inspection consistency</h3>
        <table className="stats-table"><tbody>
          <tr><th scope="row">Mean inspection</th><td>{inspectionStats.mean === null ? "—" : `${formatTime(inspectionStats.mean)} s`}</td></tr>
          <tr><th scope="row">Std. deviation</th><td>{inspectionStats.deviation === null ? "—" : `${formatTime(inspectionStats.deviation)} s`}</td></tr>
          <tr><th scope="row">Overtime</th><td>{inspectionStats.overtimeTotal ? `${inspectionStats.overtimeCount} / ${inspectionStats.overtimeTotal} (${(inspectionStats.overtimeCount / inspectionStats.overtimeTotal * 100).toFixed(1)}%)` : "—"}</td></tr>
        </tbody></table>
        <p className="insights-note">Overtime means inspection exceeded the limit saved for that solve. {inspectionStats.missingLimitCount} recorded {inspectionStats.missingLimitCount === 1 ? "solve has" : "solves have"} no saved limit and {inspectionStats.missingLimitCount === 1 ? "is" : "are"} excluded from overtime and group comparisons.</p>
        <h3 className="details-label">Inspection length vs. performance</h3>
        <p className="insights-note">Groups use the fraction of each solve&apos;s inspection limit, including overtime. First-phase averages use only solves with {settings.phases} {settings.phases === 1 ? "phase" : "phases"}.</p>
        <div className="insights-table-wrap"><table className="stats-table insights-table"><thead><tr><th scope="col">GROUP</th><th scope="col">SOLVES</th><th scope="col">MEAN SOLVE</th><th scope="col">MEAN PHASE 1</th></tr></thead><tbody>
          {inspectionStats.groups.map((group) => <tr key={group.label}><th scope="row">{group.label}<small>{group.range}</small></th><td>{group.count}</td><td>{group.solveMean === null ? "—" : `${formatTime(group.solveMean)} s`}</td><td>{group.firstPhaseMean === null ? "—" : `${formatTime(group.firstPhaseMean)} s`} <small>({group.firstPhaseCount})</small></td></tr>)}
        </tbody></table></div>
        <p className="insights-note">Numbers in parentheses are the matching first-phase sample sizes. Comparisons show association, not cause.</p>
        <h3 className="details-label">Phase performance</h3>
        <p className="insights-note">Based on {inspectionStats.phaseCount} inspected {inspectionStats.phaseCount === 1 ? "solve" : "solves"} with {settings.phases} {settings.phases === 1 ? "phase" : "phases"}. A high mean indicates time spent; a high standard deviation indicates variability.{settings.phases === 1 && " With one phase, phase 1 is the whole solve."}</p>
        <table className="stats-table insights-table"><thead><tr><th scope="col">PHASE</th><th scope="col">MEAN</th><th scope="col">STD. DEV.</th></tr></thead><tbody>{inspectionStats.phases.map((phase, index) => <tr key={index}><th scope="row">Phase {index + 1}</th><td>{phase.mean === null ? "—" : `${formatTime(phase.mean)} s`}</td><td>{phase.deviation === null ? "—" : `${formatTime(phase.deviation)} s`}</td></tr>)}</tbody></table>
      </DetailsDialog>}
      {settingsOpen && <div className="modal-backdrop" onClick={closeSettings}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="settings-title" onClick={(e) => e.stopPropagation()}>
        <div className="modal-heading"><div><div className="eyebrow muted">MAKE IT YOURS</div><h2 id="settings-title">Timer settings</h2></div><button className="icon-button" aria-label="Close settings" onClick={closeSettings}><X size={19}/></button></div>
        <p>Set up your timer for the way you practice.</p>
        <label className="setting-row"><span><strong>Number of phases</strong><small>Use the timer button or press a key to record each phase.</small></span><input type="number" min="1" max="10" value={settings.phases} onChange={(e) => { setSettings({ ...settings, phases: Math.min(10, Math.max(1, Math.round(Number(e.target.value) || 1))) }); setFinishedPhases(null); }}/></label>
        {eventLayout && event !== "444" && <label className="setting-row"><span><strong>Record named {selectedEvent.short} phases</strong><small>{analysisLayouts[eventLayout].phases.join(" → ")}. Enabling sets {analysisLayouts[eventLayout].phases.length} phases. Only new solves recorded with this layout are included in detailed analysis.{settings.eventLayouts[event] && !recordingLayout && " Inactive until the phase count matches."}</small></span><input className="checkbox" type="checkbox" checked={settings.eventLayouts[event]} onChange={(e) => { setSettings({ ...settings, phases: e.target.checked ? analysisLayouts[eventLayout].phases.length : settings.phases, eventLayouts: { ...settings.eventLayouts, [event]: e.target.checked } }); setFinishedPhases(null); }}/></label>}
        <label className="setting-row"><span><strong>Inspection time</strong><small>Start a countdown before each solve.</small></span><input className="checkbox" type="checkbox" checked={settings.inspection} onChange={(e) => setSettings({ ...settings, inspection: e.target.checked })}/></label>
        {settings.inspection && <label className="setting-row"><span><strong>Inspection duration</strong><small>From 1 to 60 seconds. Overtime is shown without a penalty.</small></span><div className="input-unit"><input type="number" min="1" max="60" value={settings.inspectionSeconds} onChange={(e) => setSettings({ ...settings, inspectionSeconds: Math.min(60, Math.max(1, Number(e.target.value) || 1)) })}/> sec</div></label>}
        <button className="done-button" onClick={closeSettings}>Done</button>
      </div></div>}
    </div>
  );
}
