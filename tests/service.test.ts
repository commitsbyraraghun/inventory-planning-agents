import { describe, expect, it } from "vitest";
import { SEED } from "@/lib/data";
import { ModelUnavailableError } from "@/lib/llm";
import { createRun, decideRun, stepRun, type Deps } from "@/lib/service";
import { memoryStore } from "@/lib/store";
import { fakeAgents } from "./fakes";

function deps(overrides: Partial<Deps> = {}): Deps & { store: ReturnType<typeof memoryStore> } {
  let n = 0;
  return {
    store: memoryStore(SEED), agents: () => fakeAgents(), liveRunsPerDay: 2, liveAccessCode: "zava-demo-code",
    newId: () => `00000000-0000-4000-8000-00000000000${++n}`, now: () => new Date().toISOString(),
    ...overrides,
  } as Deps & { store: ReturnType<typeof memoryStore> };
}

async function toDecision(d: Deps) {
  const created = await createRun(d, { request: "Heatwave in the Pacific Northwest", accessCode: "zava-demo-code" });
  const id = created.body.state!.id;
  let reply = created;
  while (reply.body.state!.stage !== "awaiting_decision") reply = await stepRun(d, id);
  return reply.body.state!;
}

describe("service", () => {
  it("stops creating live runs after the daily limit", async () => {
    const d = deps();
    const code = { accessCode: "zava-demo-code" };
    expect((await createRun(d, { request: "one run", ...code })).status).toBe(201);
    expect((await createRun(d, { request: "two runs", ...code })).status).toBe(201);
    expect((await createRun(d, { request: "three runs", ...code })).status).toBe(429);
  });

  it("rejects an empty request", async () => {
    expect((await createRun(deps(), { request: " ", accessCode: "zava-demo-code" })).status).toBe(400);
  });

  it("starts live runs only with the right access code, and never when switched off", async () => {
    expect((await createRun(deps(), { request: "Heatwave", accessCode: "guess" })).body.message).toBe("That access code is not right.");
    expect((await createRun(deps({ liveAccessCode: null }), { request: "Heatwave", accessCode: "" })).status).toBe(403);
  });

  it("says plainly when the AI budget is used up", async () => {
    const d = deps();
    const id = (await createRun(d, { request: "Heatwave", accessCode: "zava-demo-code" })).body.state!.id;
    const spent = { ...d, agents: () => ({ ...fakeAgents(), sense: async () => { throw new ModelUnavailableError("403", "budget"); } }) };
    expect((await stepRun(spent, id)).body.message).toContain("budget is used up");
  });

  it("keeps the run when the AI service is busy, and resumes later", async () => {
    const d = deps();
    const id = (await createRun(d, { request: "Heatwave", accessCode: "zava-demo-code" })).body.state!.id;
    const down = { ...d, agents: () => ({ ...fakeAgents(), sense: async () => { throw new ModelUnavailableError("429", "busy"); } }) };
    expect((await stepRun(down, id)).status).toBe(503);
    expect((await stepRun(d, id)).body.state!.stage).toBe("optimising");
  });

  it("refuses a second, racing approval", async () => {
    const d = deps();
    const waiting = await toDecision(d);
    const approve = { action: "approve", version: 1, name: "Rahul", reason: "" };
    const [a, b] = await Promise.all([decideRun(d, waiting.id, approve), decideRun(d, waiting.id, approve)]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect((await d.store.get(waiting.id))!.decisions).toHaveLength(1);
  });

  it("turns a plain-English change into a new version", async () => {
    const lineId = "P004-transfer_now-WH01-ST03";
    const d = deps({ agents: () => ({ ...fakeAgents(), interpretChange: async () => ({ answer: { understood: true, clarifyingQuestion: null, changes: [{ lineId, quantity: 2 }] }, toolUses: [], rejectedAnswers: [] }) }) });
    const waiting = await toDecision(d);
    const reply = await decideRun(d, waiting.id, { action: "change", version: 1, name: "Rahul", reason: "", message: "Send Portland one more from Chicago" });
    expect(reply.status).toBe(200);
    expect(reply.body.state!.proposal!.version).toBe(2);
    expect(reply.body.warnings).toHaveLength(1);
  });
});
