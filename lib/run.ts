// The saved state of one run. The page, the API and the recorded runs all use this shape.
import type { DemandAssessment, OptimisationChoice, ProposalText, Review } from "./contracts";
import type { OpenOrder, Plan, StockStatus, Strategy } from "./planning";

export type Stage =
  | "sensing" | "optimising" | "reviewing" | "drafting" | "awaiting_decision"
  | "completed" | "needs_clarification" | "failed";

export type Actor =
  | "Coordinator" | "Demand Sensing" | "Inventory Optimisation" | "Plan Reviewer" | "Replenishment Action" | "Planner";

export type RunEvent = {
  seq: number; actor: Actor; title: string; explanation: string; details: unknown; at: string;
};

export type Proposal = {
  version: number; plan: Plan; text: ProposalText; reviewerConcerns: string[]; changedByPlanner: string | null;
};

export type DecisionRecord = {
  version: number; action: "approve" | "reject" | "change"; name: string; reason: string; at: string;
};

export type SimulatedResult = { id: string; lineId: string; label: string };

export type RunState = {
  id: string;
  request: string;
  source: "live" | "recorded";
  stage: Stage;
  revision: number; // goes up on every save; stops two saves overwriting each other
  assessment: DemandAssessment | null;
  statuses: StockStatus[];
  overdueOrders: OpenOrder[];
  options: Record<Strategy, Plan> | null;
  choice: OptimisationChoice | null;
  review: Review | null;
  reviewRound: number;
  proposal: Proposal | null;
  decisions: DecisionRecord[];
  results: SimulatedResult[];
  outcome: "covered" | "approved" | "rejected" | null;
  error: string | null;
  events: RunEvent[];
};

export function newRun(id: string, request: string, source: RunState["source"]): RunState {
  return {
    id, request, source, stage: "sensing", revision: 0, assessment: null, statuses: [], overdueOrders: [],
    options: null, choice: null, review: null, reviewRound: 0, proposal: null, decisions: [], results: [],
    outcome: null, error: null, events: [],
  };
}

export function withEvent(state: RunState, event: Omit<RunEvent, "seq">): RunState {
  return { ...state, events: [...state.events, { ...event, seq: state.events.length + 1 }] };
}

export const isFinished = (stage: Stage) => ["completed", "needs_clarification", "failed"].includes(stage);
