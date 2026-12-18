// What the API routes do, kept apart from Next.js so it can be tested.
import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { decide, type DecisionInput } from "./approval";
import type { Agents } from "./agents";
import { advance } from "./coordinator";
import type { Dataset } from "./data";
import { ModelUnavailableError } from "./llm";
import { isFinished, newRun, type RunState } from "./run";
import type { RunStore } from "./store";

export type Reply = { status: number; body: { state?: RunState; message?: string; warnings?: string[] } };

export const CreateBody = z.strictObject({ request: z.string().trim().min(3).max(500), accessCode: z.string().max(200) });
export const DecisionBody = z.strictObject({
  version: z.number().int().min(1),
  name: z.string().max(80),
  reason: z.string().max(500),
  action: z.enum(["approve", "reject", "change"]),
  changes: z.array(z.strictObject({ lineId: z.string(), quantity: z.number() })).max(50).optional(),
  message: z.string().max(500).optional(),
});

export type Deps = {
  store: RunStore;
  agents: (data: Dataset) => Agents;
  liveRunsPerDay: number;
  liveAccessCode: string | null; // null switches live runs off
  newId: () => string;
  now: () => string;
};

function unavailable(error: ModelUnavailableError): Reply {
  return error.reason === "budget"
    ? { status: 503, body: { message: "This demo's AI budget is used up. The recorded runs show the same workflow." } }
    : { status: 503, body: { message: "The AI service is busy. Your run is saved: try the next step again in a minute, or watch the recorded run." } };
}

const sameCode = (given: string, expected: string) => {
  const digest = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(digest(given), digest(expected));
};

export async function createRun(deps: Deps, body: unknown): Promise<Reply> {
  const parsed = CreateBody.safeParse(body);
  if (!parsed.success) return { status: 400, body: { message: "Please write a request between 3 and 500 characters." } };
  if (!deps.liveAccessCode) return { status: 403, body: { message: "Live runs are switched off. The recorded runs show the same workflow." } };
  if (!sameCode(parsed.data.accessCode, deps.liveAccessCode)) return { status: 403, body: { message: "That access code is not right." } };
  const today = deps.now().slice(0, 10) + "T00:00:00.000Z";
  if ((await deps.store.countLiveRunsSince(today)) >= deps.liveRunsPerDay) {
    return { status: 429, body: { message: "Today's live runs are used up. The recorded runs show the same workflow." } };
  }
  const saved = await deps.store.save(newRun(deps.newId(), parsed.data.request, "live"));
  return saved ? { status: 201, body: { state: saved } } : { status: 409, body: { message: "Please try again." } };
}

export async function getRun(deps: Deps, id: string): Promise<Reply> {
  const state = await deps.store.get(id);
  return state ? { status: 200, body: { state } } : { status: 404, body: { message: "Run not found." } };
}

export async function stepRun(deps: Deps, id: string): Promise<Reply> {
  const state = await deps.store.get(id);
  if (!state) return { status: 404, body: { message: "Run not found." } };
  if (isFinished(state.stage) || state.stage === "awaiting_decision") return { status: 200, body: { state } };
  const data = await deps.store.loadDataset();
  try {
    const next = await advance(state, deps.agents(data), data, deps.now);
    const saved = await deps.store.save(next);
    return saved ? { status: 200, body: { state: saved } } : { status: 409, body: { state: (await deps.store.get(id))! } };
  } catch (error) {
    if (error instanceof ModelUnavailableError) return unavailable(error);
    throw error;
  }
}

export async function decideRun(deps: Deps, id: string, body: unknown): Promise<Reply> {
  const parsed = DecisionBody.safeParse(body);
  if (!parsed.success) return { status: 400, body: { message: "That decision was not in the expected form." } };
  const state = await deps.store.get(id);
  if (!state) return { status: 404, body: { message: "Run not found." } };
  const data = await deps.store.loadDataset();
  const { action, version, name, reason, changes, message } = parsed.data;

  let input: DecisionInput;
  if (action !== "change") input = { action, version, name, reason };
  else if (changes?.length) input = { action, version, name, reason, changes };
  else if (message) {
    if (!state.proposal) return { status: 409, body: { message: "There is no proposal to change." } };
    try {
      const interpreted = await deps.agents(data).interpretChange(message, state.proposal.plan);
      if (!interpreted.answer.understood || interpreted.answer.changes.length === 0) {
        return { status: 422, body: { message: interpreted.answer.clarifyingQuestion ?? "Which line and what quantity?" } };
      }
      input = { action, version, name, reason: reason || message, changes: interpreted.answer.changes };
    } catch (error) {
      if (error instanceof ModelUnavailableError) return unavailable(error);
      throw error;
    }
  } else return { status: 400, body: { message: "Say what to change." } };

  const result = decide(state, input, data, deps.now());
  if (!result.ok) return { status: 409, body: { state, message: result.message } };
  const saved = await deps.store.save(result.state);
  return saved
    ? { status: 200, body: { state: saved, warnings: result.warnings } }
    : { status: 409, body: { state: (await deps.store.get(id))!, message: "Someone else answered first. Nothing was done twice." } };
}
