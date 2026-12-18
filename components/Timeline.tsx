import type { RunEvent } from "@/lib/run";

export function Timeline({ events }: { events: RunEvent[] }) {
  if (events.length === 0) return <p className="muted">The steps will appear here.</p>;
  return (
    <ol className="timeline" aria-live="polite">
      {events.map((event) => (
        <li key={event.seq} className={`event actor-${event.actor.toLowerCase().replaceAll(" ", "-")}`}>
          <p className="event-head">
            <span className="actor">{event.actor === "Coordinator" ? "Coordinator (code)" : event.actor}</span>
            <span className="title">{event.title}</span>
          </p>
          <p>{event.explanation}</p>
          {event.details != null && (
            <details>
              <summary>Show details</summary>
              <pre>{JSON.stringify(event.details, null, 2)}</pre>
            </details>
          )}
        </li>
      ))}
    </ol>
  );
}
