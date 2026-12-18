import { describe, expect, it } from "vitest";
import { AgentAnswerError } from "@/lib/agent";
import { advance } from "@/lib/coordinator";
import { SEED } from "@/lib/data";
import { ModelUnavailableError } from "@/lib/llm";
import { isFinished, newRun, type RunState } from "@/lib/run";
import { fakeAgents, HEATWAVE_ASSESSMENT, REVISE } from "./fakes";

async function runToStop(agents: ReturnType<typeof fakeAgents>, request = "Heatwave in the Pacific Northwest") {
  let state: RunState = newRun("run-1", request, "live");
  while (!isFinished(state.stage) && state.stage !== "awaiting_decision") state = await advance(state, agents, SEED);
  return state;
}

describe("coordinator routes", () => {
  it("runs sense, optimise, review, draft, then waits for the planner", async () => {
    const agents = fakeAgents();
    const state = await runToStop(agents);
    expect(agents.calls).toEqual(["sense", "optimise", "review", "draft"]);
    expect(state.stage).toBe("awaiting_decision");
    expect(state.proposal).toMatchObject({ version: 1, reviewerConcerns: [] });
    expect(state.proposal!.plan.totals.unitsNow).toBe(123);
    expect(state.events.map((e) => e.actor)).toEqual([
      "Demand Sensing", "Coordinator", "Inventory Optimisation", "Plan Reviewer", "Coordinator", "Replenishment Action", "Coordinator",
    ]);
  });

  it("sends a plan back once, then passes the concerns to the planner", async () => {
    const agents = fakeAgents({ reviews: [REVISE, REVISE] });
    const state = await runToStop(agents);
    expect(agents.calls).toEqual(["sense", "optimise", "review", "optimise", "review", "draft"]);
    expect(state.proposal!.reviewerConcerns).toEqual(REVISE.concerns);
  });

  it("ends early when everything is healthy, and still flags the overdue order", async () => {
    const agents = fakeAgents({ assessment: { ...HEATWAVE_ASSESSMENT, productIds: ["P007"], locationIds: ["ST01", "ST02", "ST03", "ST04"] } });
    const state = await runToStop(agents, "Are we fine on interior paint?");
    expect(agents.calls).toEqual(["sense"]);
    expect(state).toMatchObject({ stage: "completed", outcome: "covered" });
    expect(state.events.at(-1)!.explanation).toContain("ORD-1001");
  });

  it("asks the planner when the request cannot be matched", async () => {
    const agents = fakeAgents({ assessment: { ...HEATWAVE_ASSESSMENT, understood: false, clarifyingQuestion: "Which products?", productIds: [], locationIds: [] } });
    const state = await runToStop(agents, "Help");
    expect(state.stage).toBe("needs_clarification");
    expect(state.events.at(-1)!.explanation).toBe("Which products?");
  });

  it("stops the run when an agent fails twice", async () => {
    const agents = fakeAgents();
    agents.optimise = async () => { throw new AgentAnswerError("Inventory Optimisation gave an unusable answer twice"); };
    const state = await runToStop(agents);
    expect(state).toMatchObject({ stage: "failed", error: expect.stringContaining("unusable") });
    expect(state.proposal).toBeNull();
  });

  it("leaves the run unchanged when the AI service is unavailable", async () => {
    const agents = fakeAgents();
    agents.sense = async () => { throw new ModelUnavailableError("429", "busy"); };
    const start = newRun("run-1", "Heatwave", "live");
    await expect(advance(start, agents, SEED)).rejects.toThrow(ModelUnavailableError);
    expect(start.stage).toBe("sensing");
  });
});
