import type { Actor, RunState } from "@/lib/run";

const STEPS: { actor: Actor; label: string }[] = [
  { actor: "Demand Sensing", label: "Sense" },
  { actor: "Inventory Optimisation", label: "Optimise" },
  { actor: "Plan Reviewer", label: "Review" },
  { actor: "Replenishment Action", label: "Draft" },
  { actor: "Planner", label: "You decide" },
];

export function StepRail({ run }: { run: RunState }) {
  const done = new Set(run.events.map((e) => e.actor));
  const sentBack = run.events.filter((e) => e.actor === "Plan Reviewer").length > 1;
  const waiting = run.stage === "awaiting_decision" && run.events.at(-1)?.actor === "Coordinator";
  return (
    <ol className="rail">
      {STEPS.map((step) => {
        const state = done.has(step.actor) ? "done" : step.actor === "Planner" && waiting ? "active" : "pending";
        return (
          <li key={step.label} className={`rail-step ${state}`}>
            <span className="dot" aria-hidden="true">{state === "done" ? "✓" : ""}</span>
            <span>{step.label}</span>
            <span className="visually-hidden">{state === "done" ? "(done)" : state === "active" ? "(waiting for you)" : "(not yet)"}</span>
            {step.label === "Review" && sentBack && <span className="tag">sent back once</span>}
          </li>
        );
      })}
    </ol>
  );
}
