import type { Actor, RunState } from "@/lib/run";

type StationId = "sense" | "optimise" | "review" | "draft" | "decide";
type StationState = "idle" | "not-yet" | "working" | "passed" | "sent-back" | "asked" | "stopped" | "waiting" | "decided";

export const STATIONS: { id: StationId; actor: Actor; name: string; who: string; nick: string }[] = [
  { id: "sense", actor: "Demand Sensing", name: "Sense", who: "Demand Sensing", nick: "the listener" },
  { id: "optimise", actor: "Inventory Optimisation", name: "Optimise", who: "Inventory Optimisation", nick: "the decision maker" },
  { id: "review", actor: "Plan Reviewer", name: "Review", who: "Plan Reviewer", nick: "the critic" },
  { id: "draft", actor: "Replenishment Action", name: "Draft", who: "Replenishment Action", nick: "the writer" },
  { id: "decide", actor: "Planner", name: "You decide", who: "A person", nick: "the terminus" },
];

const STATUS_TEXT: Record<StationState, string> = {
  idle: "", "not-yet": "Not yet", working: "Working", passed: "Done", "sent-back": "Sent back once",
  asked: "Asked you", stopped: "Stopped", waiting: "Waiting for you", decided: "Decided",
};

const STAGE_STATION: Partial<Record<RunState["stage"], StationId>> = {
  sensing: "sense", optimising: "optimise", reviewing: "review", drafting: "draft", awaiting_decision: "decide",
};

/** Where the train is, as a station index (0 to 4). Half steps sit on the code interchange between stations. */
function position(run: RunState, busy: boolean): number {
  const last = run.events.at(-1);
  if (!last) return 0;
  if (last.actor === "Planner") return 4;
  if (last.actor === "Coordinator") {
    const index = STATIONS.findIndex((s) => s.id === STAGE_STATION[run.stage]);
    if (run.stage === "awaiting_decision") return 4;
    if (index >= 0 && busy) return index;
    const before = [...run.events].reverse().find((e) => e.actor !== "Coordinator");
    const from = STATIONS.findIndex((s) => s.actor === before?.actor);
    return from < 0 ? 0 : from + 0.5;
  }
  return Math.max(0, STATIONS.findIndex((s) => s.actor === last.actor));
}

export function stationStates(run: RunState | null, busy: boolean): Record<StationId, StationState> {
  const states = Object.fromEntries(STATIONS.map((s) => [s.id, run ? "not-yet" : "idle"])) as Record<StationId, StationState>;
  if (!run) return states;
  for (const s of STATIONS) if (run.events.some((e) => e.actor === s.actor)) states[s.id] = "passed";
  const reviews = run.events.filter((e) => e.actor === "Plan Reviewer").length;
  if (reviews > 1) states.review = "sent-back";
  if (run.stage === "needs_clarification") states.sense = "asked";
  if (run.stage === "awaiting_decision" && run.events.at(-1)?.actor === "Coordinator") states.decide = "waiting";
  if (run.stage === "completed") states.decide = "decided";
  if (busy) {
    const current = STAGE_STATION[run.stage];
    if (current && current !== "decide") states[current] = "working";
  }
  if (run.stage === "failed") {
    const at = STATIONS[Math.floor(position(run, false))];
    states[at.id] = "stopped";
  }
  return states;
}

export function LineMap({ run, busy, onStation }: { run: RunState | null; busy: boolean; onStation?: (actor: Actor) => void }) {
  const states = stationStates(run, busy);
  const at = run ? position(run, busy) : 0;
  const looped = states.review === "sent-back";
  // How far the line is lit: up to the train, or the furthest station already passed.
  const reached = run ? Math.max(at, ...STATIONS.map((s, i) => (["passed", "sent-back", "decided"].includes(states[s.id]) ? i : 0))) : 4;

  return (
    <div className={`line-map${run ? " running" : ""}`} style={{ "--at": at, "--reached": reached } as React.CSSProperties}>
      <ol className="stations">
        {STATIONS.map((s) => {
          const state = states[s.id];
          const clickable = Boolean(onStation && run) && (s.id === "decide" ? state === "waiting" || state === "decided" : state !== "not-yet");
          const content = (
            <>
              <span className="marker" aria-hidden="true" />
              <span className="name">{s.name}</span>
              <span className="who">{s.who}, <em>{s.nick}</em></span>
              {state !== "idle" && <span className={`status status-${state}`}>{STATUS_TEXT[state]}</span>}
            </>
          );
          return (
            <li key={s.id} className={`station station-${s.id} is-${state}`}>
              {clickable ? (
                <button type="button" className="stop" onClick={() => onStation!(s.actor)} aria-label={`${s.name}: ${STATUS_TEXT[state]}. Show this stop.`}>
                  {content}
                </button>
              ) : (
                <div className="stop">{content}</div>
              )}
            </li>
          );
        })}
      </ol>
      <span className={`loop${looped ? " taken" : ""}`} aria-hidden="true">
        <span className="loop-label">{looped ? "Sent back once" : "Can send back once"}</span>
      </span>
      {[0, 1, 2, 3].map((i) => <span key={i} className="interchange" style={{ "--i": i } as React.CSSProperties} aria-hidden="true" />)}
      {run && <span className={`train${busy ? " moving" : ""}`} aria-hidden="true" />}
    </div>
  );
}

export function LineKey() {
  return (
    <ul className="line-key" aria-label="Map key">
      <li><span className="key-line agent" aria-hidden="true" />AI agent: reads and writes, never does maths</li>
      <li><span className="key-ring" aria-hidden="true" />Code: routes the run, does every calculation, checks answers</li>
      <li><span className="key-line person" aria-hidden="true" />A person: nothing happens without their yes</li>
    </ul>
  );
}
