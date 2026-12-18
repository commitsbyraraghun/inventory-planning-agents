import { beforeAll, describe, expect, it } from "vitest";
import { applyChanges, decide } from "@/lib/approval";
import { advance } from "@/lib/coordinator";
import { SEED } from "@/lib/data";
import { isFinished, newRun, type RunState } from "@/lib/run";
import { fakeAgents } from "./fakes";

const AT = "2026-07-13T08:00:00.000Z";
let waiting: RunState;

beforeAll(async () => {
  const agents = fakeAgents();
  waiting = newRun("abcdef12-run", "Heatwave", "live");
  while (!isFinished(waiting.stage) && waiting.stage !== "awaiting_decision") waiting = await advance(waiting, agents, SEED);
});

const portlandFromChicago = "P004-transfer_now-WH01-ST03";

describe("approval gate", () => {
  it("records simulated actions only after approval of the current version", () => {
    const result = decide(waiting, { action: "approve", version: 1, name: "Rahul", reason: "" }, SEED, AT);
    if (!result.ok) throw new Error(result.message);
    expect(result.state).toMatchObject({ stage: "completed", outcome: "approved" });
    expect(result.state.results).toHaveLength(waiting.proposal!.plan.lines.length);
    expect(result.state.results[0].id).toBe("SIM-TR-ABCDEF-01");
    expect(result.state.results.every((r) => r.label.includes("simulated"))).toBe(true);
  });

  it("does nothing on a second approval", () => {
    const first = decide(waiting, { action: "approve", version: 1, name: "Rahul", reason: "" }, SEED, AT);
    if (!first.ok) throw new Error(first.message);
    const second = decide(first.state, { action: "approve", version: 1, name: "Rahul", reason: "" }, SEED, AT);
    expect(second).toEqual({ ok: false, message: "This run is not waiting for a decision, so nothing was done." });
  });

  it("refuses an old version", () => {
    const changed = decide(waiting, { action: "change", version: 1, name: "Rahul", reason: "Fill Portland's gap", changes: [{ lineId: portlandFromChicago, quantity: 2 }] }, SEED, AT);
    if (!changed.ok) throw new Error(changed.message);
    expect(changed.state.proposal!.version).toBe(2);
    expect(changed.state.stage).toBe("awaiting_decision");
    const stale = decide(changed.state, { action: "approve", version: 1, name: "Rahul", reason: "" }, SEED, AT);
    expect(stale.ok).toBe(false);
  });

  it("warns when a change dips into safety stock, and closes the gap", () => {
    const result = applyChanges(SEED, waiting.proposal!.plan, [{ lineId: portlandFromChicago, quantity: 2 }]);
    if (!result.ok) throw new Error(result.errors.join());
    expect(result.warnings).toEqual(["Chicago would drop to 29 Leaf Blower X2, below its safety stock of 30."]);
    expect(result.plan.totals.unitsShort).toBe(0);
  });

  it("refuses to send more than a warehouse has", () => {
    const result = applyChanges(SEED, waiting.proposal!.plan, [{ lineId: portlandFromChicago, quantity: 40 }]);
    expect(result).toEqual({ ok: false, errors: ["Chicago has 45 Leaf Blower X2, so it cannot send 54 now."] });
  });

  it("needs a reason to reject, and then records nothing", () => {
    expect(decide(waiting, { action: "reject", version: 1, name: "", reason: " " }, SEED, AT)).toEqual({ ok: false, message: "Please give a reason." });
    const result = decide(waiting, { action: "reject", version: 1, name: "", reason: "Too risky" }, SEED, AT);
    if (!result.ok) throw new Error(result.message);
    expect(result.state).toMatchObject({ outcome: "rejected", results: [] });
    expect(result.state.decisions[0].name).toBe("Not given");
  });
});
