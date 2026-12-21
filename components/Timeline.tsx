import type { RunEvent } from "@/lib/run";

const kind = (actor: RunEvent["actor"]) => (actor === "Coordinator" ? "code" : actor === "Planner" ? "person" : "agent");

export function Timeline({ events }: { events: RunEvent[] }) {
  if (events.length === 0) return <p className="muted">The first stop appears here as soon as the run departs.</p>;
  return (
    <ol className="timeline" aria-live="polite">
      {events.map((event, i) => {
        const next = events[i + 1];
        // The line turns green on the last leg into the person's decision.
        const intoTerminus = event.actor === "Replenishment Action" || event.actor === "Planner" || next?.actor === "Planner";
        // The coordinator routing a reviewer's objection back to the optimiser is drawn as a loop off the line.
        const sendsBack = event.actor === "Coordinator" && events[i - 1]?.actor === "Plan Reviewer" && next?.actor === "Inventory Optimisation";
        return (
        <li key={event.seq} id={`stop-${event.seq}`} className={`stop-row is-${kind(event.actor)}${intoTerminus ? " into-terminus" : ""}${sendsBack ? " sends-back" : ""}`} tabIndex={-1}>
          <span className="stop-dot" aria-hidden="true" />
          <div className="stop-body">
            <p className="stop-head">
              <span className="actor">{event.actor === "Coordinator" ? "Coordinator (code)" : event.actor}</span>
              <span className="title">{event.title}</span>
            </p>
            {sendsBack && <span className="branch">Back to Optimise, once</span>}
            <p className="explanation">{event.explanation}</p>
          </div>
        </li>
        );
      })}
    </ol>
  );
}
