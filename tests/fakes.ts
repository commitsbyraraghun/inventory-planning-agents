import type { AgentResult } from "@/lib/agent";
import type { Agents } from "@/lib/agents";
import type { DemandAssessment, OptimisationChoice, Review } from "@/lib/contracts";

const result = <T>(answer: T): AgentResult<T> => ({ answer, toolUses: [], rejectedAnswers: [] });

export const HEATWAVE_ASSESSMENT: DemandAssessment = {
  understood: true, clarifyingQuestion: null, productIds: ["P004", "P005", "P006"], locationIds: ["ST03", "ST04"],
  relevantSignalIds: ["SIG01", "SIG02", "SIG07"], summary: "A heatwave is lifting demand for outdoor power tools in Portland and Seattle.",
};
export const CHOICE: OptimisationChoice = {
  strategy: "transfer_and_wait", summary: "Move warehouse stock now and use the open order for the rest.", tradeOffs: ["Relies on a delayed supplier."],
};
export const PASS: Review = { verdict: "pass", concerns: [], summary: "The plan states its risks." };
export const REVISE: Review = { verdict: "revise", concerns: ["The open order is from a delayed supplier."], summary: "A risk is not stated." };

/** Fake agents with fixed answers. Override any of them per test. */
export function fakeAgents(overrides: Partial<{ assessment: DemandAssessment; choice: OptimisationChoice; reviews: Review[] }> = {}): Agents & { calls: string[] } {
  const reviews = [...(overrides.reviews ?? [PASS])];
  const calls: string[] = [];
  return {
    calls,
    sense: async () => (calls.push("sense"), result(overrides.assessment ?? HEATWAVE_ASSESSMENT)),
    optimise: async () => (calls.push("optimise"), result(overrides.choice ?? CHOICE)),
    review: async () => (calls.push("review"), result(reviews.shift() ?? PASS)),
    draft: async () => (calls.push("draft"), result({ title: "Heatwave cover", summary: "Move stock now.", decisionsNeeded: ["Portland is one unit short."] })),
    interpretChange: async () => (calls.push("interpretChange"), result({ understood: true, clarifyingQuestion: null, changes: [] })),
  };
}
