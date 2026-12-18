// The coordinator: plain code that decides what happens next. It never asks an AI where to go.
import { AgentAnswerError, type AgentResult } from "./agent";
import type { Agents } from "./agents";
import { getLocation, getProduct, type Dataset } from "./data";
import { buildPlan, openOrders, scopeStatuses, STRATEGIES, type Plan, type Strategy } from "./planning";
import { withEvent, type Actor, type RunState } from "./run";

const MAX_REVIEW_ROUNDS = 2;

function agentEvent(state: RunState, actor: Actor, title: string, result: AgentResult<unknown>, explanation: string, at: string) {
  return withEvent(state, { actor, title, explanation, at, details: { answer: result.answer, toolUses: result.toolUses, rejectedAnswers: result.rejectedAnswers } });
}

const route = (state: RunState, title: string, explanation: string, at: string, details: unknown = null) =>
  withEvent(state, { actor: "Coordinator", title, explanation, at, details });

/**
 * Runs exactly one step and returns the new state. A ModelUnavailableError is thrown on purpose:
 * the caller keeps the old state, so the run can be resumed.
 */
export async function advance(state: RunState, agents: Agents, data: Dataset, now = () => new Date().toISOString()): Promise<RunState> {
  try {
    return await step(state, agents, data, now);
  } catch (error) {
    if (!(error instanceof AgentAnswerError)) throw error;
    const failed = { ...state, stage: "failed" as const, error: error.message };
    return route(failed, "Run stopped", `${error.message} Nothing was proposed or ordered.`, now());
  }
}

async function step(state: RunState, agents: Agents, data: Dataset, now: () => string): Promise<RunState> {
  switch (state.stage) {
    case "sensing": {
      const result = await agents.sense(state.request);
      const a = result.answer;
      let next = agentEvent(state, "Demand Sensing", "Read the situation", result, a.summary, now());
      if (!a.understood) {
        next = { ...next, stage: "needs_clarification", assessment: a };
        return route(next, "Needs your input", a.clarifyingQuestion ?? "Please name a product category or a place.", now());
      }
      const scope = { productIds: a.productIds, locationIds: a.locationIds };
      const statuses = scopeStatuses(data, scope);
      const overdue = openOrders(data).filter((o) => o.overdue);
      next = { ...next, assessment: a, statuses, overdueOrders: overdue };
      const flagged = overdue.map((o) => `${o.orderId} (${o.quantity} ${getProduct(data, o.productId).name}) was due ${o.expectedDate} and has not arrived, so it is not counted. Please check it with the supplier.`);
      const exposed = statuses.filter((s) => s.status !== "adequate");
      if (exposed.length === 0) {
        next = { ...next, stage: "completed", outcome: "covered" };
        return route(next, "You are covered", ["Every product in scope is above its reorder point. No action is needed.", ...flagged].join(" "), now(), { statuses, overdue });
      }
      next = { ...next, stage: "optimising" };
      const critical = exposed.filter((s) => s.status === "critical");
      const list = critical.map((s) => `${getProduct(data, s.productId).name} in ${getLocation(data, s.locationId).city} (${s.daysOfCover?.toFixed(1)} days left)`).join(", ");
      return route(next, "Sent to optimisation", [
        `${exposed.length} product and place combinations need stock.`,
        critical.length ? `Critical, because a new order would arrive too late: ${list}.` : "",
        ...flagged,
      ].filter(Boolean).join(" "), now(), { statuses, overdue });
    }

    case "optimising": {
      const a = state.assessment!;
      const scope = { productIds: a.productIds, locationIds: a.locationIds };
      const options = Object.fromEntries(STRATEGIES.map((s) => [s, buildPlan(data, scope, s)])) as Record<Strategy, Plan>;
      const concerns = state.review?.verdict === "revise" ? state.review.concerns : [];
      const result = await agents.optimise({ request: state.request, scope, demandSummary: a.summary, reviewerConcerns: concerns }, options);
      const next = { ...state, options, choice: result.answer, stage: "reviewing" as const };
      return agentEvent(next, "Inventory Optimisation", `Chose: ${result.answer.strategy.replaceAll("_", " ")}`, result, result.answer.summary, now());
    }

    case "reviewing": {
      const plan = state.options![state.choice!.strategy];
      const result = await agents.review({ request: state.request, choice: state.choice! }, plan);
      const round = state.reviewRound + 1;
      let next = agentEvent({ ...state, review: result.answer, reviewRound: round }, "Plan Reviewer", result.answer.verdict === "pass" ? "Passed the plan" : "Sent the plan back", result, result.answer.summary, now());
      if (result.answer.verdict === "revise" && round < MAX_REVIEW_ROUNDS) {
        next = { ...next, stage: "optimising" };
        return route(next, "Back to optimisation", "The reviewer found a problem, so the optimiser gets one more try with the concerns.", now());
      }
      next = { ...next, stage: "drafting" };
      return result.answer.verdict === "pass"
        ? route(next, "Sent for drafting", "The reviewer passed the plan.", now())
        : route(next, "Sent for drafting with concerns", "The reviewer still has concerns. They will be shown to you with the proposal.", now());
    }

    case "drafting": {
      const plan = state.options![state.choice!.strategy];
      const concerns = state.review?.verdict === "revise" ? state.review.concerns : [];
      const result = await agents.draft({ choice: state.choice!, reviewerConcerns: concerns }, plan);
      const next = {
        ...state, stage: "awaiting_decision" as const,
        proposal: { version: 1, plan, text: result.answer, reviewerConcerns: concerns, changedByPlanner: null },
      };
      const withDraft = agentEvent(next, "Replenishment Action", "Drafted the proposal", result, result.answer.summary, now());
      return route(withDraft, "Waiting for you", "Nothing is moved or bought until you approve this exact version.", now());
    }

    default:
      return state;
  }
}
