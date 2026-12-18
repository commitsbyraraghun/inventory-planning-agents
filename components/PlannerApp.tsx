"use client";

import { useEffect, useState } from "react";
import { decide, type DecisionInput } from "@/lib/approval";
import { SEED } from "@/lib/data";
import type { RecordedRun } from "@/lib/recorded";
import { isFinished, type RunState } from "@/lib/run";
import { DecisionPanel } from "./DecisionPanel";
import { Outcome } from "./Outcome";
import { StepRail } from "./StepRail";
import { Timeline } from "./Timeline";

type Mode = { kind: "recorded"; key: string } | { kind: "live" };

async function call(path: string, body?: unknown) {
  const response = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
  return { status: response.status, ...(await response.json()) } as { status: number; state?: RunState; message?: string; warnings?: string[] };
}

export function PlannerApp({ recorded, liveEnabled }: { recorded: RecordedRun[]; liveEnabled: boolean }) {
  const [mode, setMode] = useState<Mode>({ kind: "recorded", key: recorded[0].key });
  const [run, setRun] = useState<RunState>(recorded[0].state);
  const [shown, setShown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [accessCode, setAccessCode] = useState("");
  const [request, setRequest] = useState("A prolonged heatwave is hitting the Pacific Northwest. Are we covered on outdoor power tools?");
  const current = mode.kind === "recorded" ? recorded.find((r) => r.key === mode.key)! : null;

  // Recorded runs replay one event at a time. People who prefer less motion see everything at once.
  useEffect(() => {
    if (mode.kind !== "recorded") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setShown(run.events.length);
    if (shown >= run.events.length) return;
    const timer = setTimeout(() => setShown((n) => n + 1), 900);
    return () => clearTimeout(timer);
  }, [mode, shown, run.events.length]);

  const pick = (next: RecordedRun) => {
    setMode({ kind: "recorded", key: next.key });
    setRun(next.state);
    setShown(0);
    setNotice(null);
  };

  const visible = mode.kind === "recorded" ? { ...run, events: run.events.slice(0, shown) } : run;
  const replaying = mode.kind === "recorded" && shown < run.events.length;

  async function startLive() {
    setBusy(true);
    setNotice(null);
    const created = await call("/api/runs", { request, accessCode });
    if (!created.state) {
      setNotice(created.message ?? "Could not start a run.");
      return setBusy(false);
    }
    setMode({ kind: "live" });
    let state = created.state;
    setRun(state);
    while (!isFinished(state.stage) && state.stage !== "awaiting_decision") {
      const reply = await call(`/api/runs/${state.id}/step`);
      if (!reply.state) {
        setNotice(reply.message ?? "Something went wrong.");
        return setBusy(false);
      }
      state = reply.state;
      setRun(state);
    }
    setBusy(false);
  }

  async function onDecide(input: DecisionInput | (Omit<DecisionInput, "changes"> & { action: "change"; message: string })) {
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

  return (
    <div className="app">
      <section className="panel request" aria-labelledby="request-heading">
        <h2 id="request-heading">1. The request</h2>
        <div className="scenarios" role="group" aria-label="Recorded scenarios">
          {recorded.map((r) => (
            <button key={r.key} type="button" className={mode.kind === "recorded" && mode.key === r.key ? "chip selected" : "chip"} aria-pressed={mode.kind === "recorded" && mode.key === r.key} onClick={() => pick(r)}>
              {r.title}
            </button>
          ))}
        </div>
        {current && (
          <p className="quote">&ldquo;{current.request}&rdquo;<span className="badge">Recorded run, {current.model}, {current.recordedAt.slice(0, 10)}</span></p>
        )}
        {liveEnabled && (
          <form className="live" onSubmit={(e) => { e.preventDefault(); startLive(); }}>
            <label htmlFor="live-request">Or ask your own question with the live agents (needs the access code you were given)</label>
            <textarea id="live-request" value={request} maxLength={500} rows={2} onChange={(e) => setRequest(e.target.value)} />
            <label htmlFor="access-code">Access code</label>
            <input id="access-code" type="password" autoComplete="off" value={accessCode} maxLength={200} onChange={(e) => setAccessCode(e.target.value)} />
            <button type="submit" disabled={busy}>{busy ? "Running…" : "Run it live"}</button>
          </form>
        )}
      </section>

      <section className="panel" aria-labelledby="workflow-heading">
        <h2 id="workflow-heading">2. The workflow</h2>
        <StepRail run={visible} />
        <Timeline events={visible.events} />
        {replaying && <button type="button" className="link" onClick={() => setShown(run.events.length)}>Skip to the decision</button>}
        {busy && <p className="status" role="status">Working on the next step…</p>}
      </section>

      {notice && <p className="notice" role="alert">{notice}</p>}

      {!replaying && run.stage === "awaiting_decision" && run.proposal && (
        <DecisionPanel run={run} busy={busy} live={mode.kind === "live"} onDecide={onDecide} />
      )}
      {!replaying && isFinished(run.stage) && <Outcome run={run} />}
    </div>
  );
}
