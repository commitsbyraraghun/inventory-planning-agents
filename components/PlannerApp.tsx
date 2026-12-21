"use client";

import { useEffect, useRef, useState } from "react";
import { decide, type DecisionInput } from "@/lib/approval";
import { SEED } from "@/lib/data";
import type { RecordedRun } from "@/lib/recorded";
import { isFinished, type Actor, type RunState } from "@/lib/run";
import { DecisionPanel } from "./DecisionPanel";
import { LineKey, LineMap } from "./LineMap";
import { Outcome } from "./Outcome";
import { Timeline } from "./Timeline";

type Mode = { kind: "idle" } | { kind: "recorded"; key: string } | { kind: "live-setup" } | { kind: "live" };

const SUGGESTIONS = [
  "Are we running low on leaf blowers anywhere?",
  "Do Boston and Brooklyn have enough chainsaws for the next month?",
  "How are we doing?",
];

async function call(path: string, body?: unknown) {
  const response = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
  return { status: response.status, ...(await response.json()) } as { status: number; state?: RunState; message?: string; warnings?: string[] };
}

export function PlannerApp({ recorded, liveEnabled }: { recorded: RecordedRun[]; liveEnabled: boolean }) {
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  const [run, setRun] = useState<RunState | null>(null);
  const [shown, setShown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [accessCode, setAccessCode] = useState("");
  const [request, setRequest] = useState(SUGGESTIONS[0]);
  const journey = useRef<HTMLElement>(null);
  const current = mode.kind === "recorded" ? recorded.find((r) => r.key === mode.key)! : null;

  // A recorded run calls at one stop a second, and only after the visitor chooses to watch it.
  // People who prefer less motion see every stop at once.
  useEffect(() => {
    if (mode.kind !== "recorded" || !run) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(run.events.length);
    if (shown >= run.events.length) return;
    const timer = setTimeout(() => setShown((n) => n + 1), shown === 0 ? 350 : 1000);
    return () => clearTimeout(timer);
  }, [mode, shown, run]);

  const toJourney = () => requestAnimationFrame(() => journey.current?.scrollIntoView({ behavior: "smooth", block: "start" }));

  const watch = (next: RecordedRun) => {
    setMode({ kind: "recorded", key: next.key });
    setRun(next.state);
    setShown(0);
    setNotice(null);
    toJourney();
  };

  const goLive = () => {
    setMode({ kind: "live-setup" });
    setRun(null);
    setNotice(null);
    toJourney();
  };

  const visible = run && mode.kind === "recorded" ? { ...run, events: run.events.slice(0, shown) } : run;
  const replaying = mode.kind === "recorded" && !!run && shown < run.events.length;

  function showStop(actor: Actor) {
    if (!visible) return;
    if (actor === "Planner") {
      document.getElementById("decision-heading")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const event = [...visible.events].reverse().find((e) => e.actor === actor);
    const row = event && document.getElementById(`stop-${event.seq}`);
    if (row) {
      row.scrollIntoView({ behavior: "smooth", block: "center" });
      row.focus({ preventScroll: true });
    }
  }

  async function startLive() {
    setBusy(true);
    setNotice(null);
    const created = await call("/api/runs", { request, accessCode });
    if (!created.state) {
      setNotice(created.message ?? "Could not start a run. Try again in a moment.");
      return setBusy(false);
    }
    setMode({ kind: "live" });
    let state = created.state;
    setRun(state);
    while (!isFinished(state.stage) && state.stage !== "awaiting_decision") {
      const reply = await call(`/api/runs/${state.id}/step`);
      if (!reply.state) {
        setNotice(reply.message ?? "Something went wrong on the line. Your run is saved; try again in a moment.");
        return setBusy(false);
      }
      state = reply.state;
      setRun(state);
    }
    setBusy(false);
  }

  async function onDecide(input: DecisionInput | (Omit<DecisionInput, "changes"> & { action: "change"; message: string })) {
    if (!run) return;
    setNotice(null);
    if (mode.kind === "recorded") {
      if (!("changes" in input) && input.action === "change") return setNotice("Plain-English changes need a live run. Use the quantity fields instead.");
      const result = decide(run, input as DecisionInput, SEED, new Date().toISOString());
      if (!result.ok) return setNotice(result.message);
      setRun(result.state);
      setShown(result.state.events.length);
      if (result.warnings.length) setNotice(result.warnings.join(" "));
      return;
    }
    setBusy(true);
    const reply = await call(`/api/runs/${run.id}/decision`, input);
    setBusy(false);
    if (reply.state) setRun(reply.state);
    setNotice([reply.message, ...(reply.warnings ?? [])].filter(Boolean).join(" ") || null);
  }

  const departed = mode.kind !== "idle";

  return (
    <>
      <section className="hero" aria-labelledby="hero-heading">
        <h1 id="hero-heading">A planner asks one question. Four AI agents work it out. A person decides.</h1>
        <p className="lede">
          Follow one stock question down the line. The agents read, choose, argue and write. Plain code does every
          calculation and keeps them in order. Nothing is moved or bought until a person says yes.
        </p>

        <figure className="map-frame">
          <LineMap run={visible} busy={busy} onStation={departed ? showStop : undefined} />
          <figcaption><LineKey /></figcaption>
        </figure>

        <div className="departures" role="group" aria-label="Choose how to ride the line">
          <button type="button" className={`departure recorded${mode.kind === "recorded" ? " chosen" : ""}`} onClick={() => watch(current ?? recorded[0])}>
            <span className="platform" aria-hidden="true">1</span>
            <span className="dest">Watch the recorded run</span>
            <span className="via">A real run, replayed. Free, about ten seconds, then you make the call.</span>
          </button>
          <button
            type="button"
            className={`departure live${mode.kind === "live" || mode.kind === "live-setup" ? " chosen" : ""}`}
            onClick={goLive}
            disabled={!liveEnabled}
          >
            <span className="platform" aria-hidden="true">2</span>
            <span className="dest">Run it live</span>
            <span className="via">
              {liveEnabled ? "Ask your own question. Needs an access code from Rahul." : "Live runs are switched off right now. Watch the recorded run instead."}
            </span>
          </button>
        </div>
      </section>

      {departed && (
        <section className="journey" ref={journey} aria-labelledby="journey-heading">
          <div className="journey-head">
            <h2 id="journey-heading">{mode.kind === "recorded" ? "The recorded run" : "Your live run"}</h2>
            {mode.kind === "recorded" && (
              <div className="routes" role="group" aria-label="Recorded scenarios">
                {recorded.map((r) => (
                  <button key={r.key} type="button" className={`route${current?.key === r.key ? " selected" : ""}`} aria-pressed={current?.key === r.key} onClick={() => watch(r)}>
                    {r.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          {current && (
            <blockquote className="request">
              <p>{current.request}</p>
              <footer>Recorded on {current.recordedAt.slice(0, 10)} with {current.model}</footer>
            </blockquote>
          )}

          {(mode.kind === "live-setup" || (mode.kind === "live" && run && isFinished(run.stage) && run.stage !== "completed")) && (
            <form className="live-form" onSubmit={(e) => { e.preventDefault(); startLive(); }}>
              <label htmlFor="live-request">Your question</label>
              <textarea id="live-request" value={request} maxLength={500} rows={2} onChange={(e) => setRequest(e.target.value)} />
              <div className="suggestions" role="group" aria-label="Example questions">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" className="suggestion" onClick={() => setRequest(s)}>{s}</button>
                ))}
              </div>
              <label htmlFor="access-code">Access code</label>
              <input id="access-code" type="password" autoComplete="off" value={accessCode} maxLength={200} onChange={(e) => setAccessCode(e.target.value)} />
              <p className="hint">About 30 to 60 seconds per run. The vague question shows the first agent asking instead of guessing.</p>
              <button type="submit" className="primary" disabled={busy || !accessCode || !request.trim()}>{busy ? "On the line…" : "Depart"}</button>
            </form>
          )}

          {mode.kind === "live" && run && <blockquote className="request"><p>{run.request}</p><footer>Live run</footer></blockquote>}

          {visible && (
            <div className="stops">
              <Timeline events={visible.events} />
              {replaying && <button type="button" className="text-button" onClick={() => setShown(run!.events.length)}>Skip to the decision</button>}
              {busy && <p className="working-note" role="status">Working on the next stop…</p>}
            </div>
          )}

          {notice && <p className="notice" role="alert">{notice}</p>}
        </section>
      )}

      {run && !replaying && run.stage === "awaiting_decision" && run.proposal && (
        <DecisionPanel run={run} busy={busy} live={mode.kind === "live"} onDecide={onDecide} />
      )}
      {run && !replaying && isFinished(run.stage) && <Outcome run={run} />}
    </>
  );
}
