// What the real agents are shown. The model is scripted, so no AI is called.
import { describe, expect, it } from "vitest";
import { createAgents } from "@/lib/agents";
import { SEED } from "@/lib/data";
import type { Model } from "@/lib/llm";
import { buildPlan, STRATEGIES } from "@/lib/planning";

const scope = { productIds: ["P004", "P005", "P006"], locationIds: ["ST03", "ST04"] };
const options = Object.fromEntries(STRATEGIES.map((s) => [s, buildPlan(SEED, scope, s)])) as Record<(typeof STRATEGIES)[number], ReturnType<typeof buildPlan>>;
const choice = { strategy: "transfer_and_wait" as const, summary: "Move stock now and use the open order.", tradeOffs: [] };

/** Calls the given tools in order, then submits `answer`. */
function scripted(tools: string[], answer: unknown): Model {
  const turns = [...tools.map((name) => [name, {}] as const), ["submit_answer", answer] as const];
  return {
    async complete() {
      const [name, args] = turns.shift()!;
      return { content: "", toolCalls: [{ id: name, name, arguments: JSON.stringify(args) }] };
    },
  };
}

describe("Inventory Optimisation sees the supply facts behind each option", () => {
  it("shows who supplies new purchases, that the supplier is delayed, and when they arrive", async () => {
    const agents = createAgents(scripted(["compare_plans", "get_open_orders"], choice), SEED);
    const { toolUses } = await agents.optimise({ request: "Heatwave", scope, demandSummary: "Exposed.", reviewerConcerns: [] }, options);
    const compared = toolUses.find((u) => u.tool === "compare_plans")!.output as { strategy: string; newPurchases: unknown }[];
    const byStrategy = Object.fromEntries(compared.map((o) => [o.strategy, o.newPurchases]));
    expect(byStrategy.transfer_and_wait).toEqual([]);
    expect(byStrategy.transfer_and_buy).toEqual([
      { supplier: "PowerTool Depot", supplierDelayed: true, units: 81, earliestArrival: "2026-08-03" },
    ]);

    const orders = toolUses.find((u) => u.tool === "get_open_orders")!.output as { orderId: string }[];
    expect(orders.find((o) => o.orderId === "ORD-1004")).toMatchObject({
      supplier: "PowerTool Depot", supplierDelayed: true, plannedAsDaysLate: 7,
    });
  });
});

describe("Every plan line explains its own date", () => {
  it("shows why later transfers arrive when they do", async () => {
    const review = { verdict: "pass", concerns: [], summary: "Fine." };
    const agents = createAgents(scripted(["get_plan_details", "get_open_orders"], review), SEED);
    const { toolUses } = await agents.review({ request: "Heatwave", choice }, options.transfer_and_wait);
    const lines = (toolUses.find((u) => u.tool === "get_plan_details")!.output as { lines: { lineId: string; arrivesBy: string; timing: string }[] }).lines;
    expect(lines.find((l) => l.lineId === "P004-transfer_later-WH01-ST03")).toMatchObject({
      arrivesBy: "2026-08-02",
      timing: "After ORD-1004 lands in Chicago: expected 2026-07-23, plus 7 days allowed for the supplier delay, plus 3 days to move",
    });
    expect(lines.find((l) => l.lineId === "P004-transfer_now-WH01-ST04")!.timing).toBe("Moves now: 3 days to arrive");
    const bought = options.transfer_and_buy.lines.find((l) => l.kind === "purchase")!;
    const buyAgents = createAgents(scripted(["get_plan_details", "get_open_orders"], review), SEED);
    const buyUses = (await buyAgents.review({ request: "Heatwave", choice }, options.transfer_and_buy)).toolUses;
    const buyLines = (buyUses.find((u) => u.tool === "get_plan_details")!.output as { lines: { lineId: string; timing: string }[] }).lines;
    expect(buyLines.find((l) => l.lineId === bought.lineId)!.timing).toBe("Ordered now from PowerTool Depot: 21 days lead time");
  });
});

describe("Replenishment Action cannot misstate a move", () => {
  const wrong = {
    title: "Transfer and wait", summary: "Move stock now and use the open order.",
    decisionsNeeded: ["Approve moving 14 Leaf Blower X2 from Chicago to Seattle, 11 from Chicago to Portland and 10 from Dallas to Portland."],
  };
  const right = { ...wrong, decisionsNeeded: ["Approve moving 14 Leaf Blower X2 from Chicago to Seattle, 1 from Chicago to Portland and 10 from Dallas to Portland."] };

  it("rejects a quantity between two cities that no plan line has, then accepts the corrected text", async () => {
    const turns = [["get_plan_details", {}], ["submit_answer", wrong], ["submit_answer", right]] as const;
    const model: Model = {
      async complete() {
        const [name, args] = turns[calls++];
        return { content: "", toolCalls: [{ id: `c${calls}`, name, arguments: JSON.stringify(args) }] };
      },
    };
    let calls = 0;
    const result = await createAgents(model, SEED).draft({ choice, reviewerConcerns: [] }, options.transfer_and_wait);
    expect(result.rejectedAnswers).toHaveLength(1);
    expect(result.rejectedAnswers[0]).toContain("11 from Chicago to Portland");
    expect(result.answer).toEqual(right);
  });

  it("checks a move to a list of cities against the total of those lines", async () => {
    // All locations: Chicago later sends 36 to Portland, 35 to Seattle, 25 to Boston and 24 to Brooklyn, 120 in all.
    const network = { productIds: ["P004"], locationIds: ["ST01", "ST02", "ST03", "ST04", "WH01", "WH02"] };
    const plan = buildPlan(SEED, network, "transfer_and_wait");
    const text = (n: number) => ({
      title: "Transfer and wait", summary: "Move stock now and use the open order.",
      decisionsNeeded: [`Approve moving ${n} units from Chicago to Portland, Seattle, Boston and Brooklyn once ORD-1004 lands.`],
    });
    const turns = [["get_plan_details", {}], ["submit_answer", text(96)], ["submit_answer", text(120)]] as const;
    let calls = 0;
    const model: Model = {
      async complete() {
        const [name, args] = turns[calls++];
        return { content: "", toolCalls: [{ id: `c${calls}`, name, arguments: JSON.stringify(args) }] };
      },
    };
    const result = await createAgents(model, SEED).draft({ choice, reviewerConcerns: [] }, plan);
    expect(result.rejectedAnswers).toHaveLength(1);
    expect(result.rejectedAnswers[0]).toContain('"96 units from Chicago to Portland, Seattle, Boston and Brooklyn" does not match');
    expect(result.answer).toEqual(text(120));
  });
});
