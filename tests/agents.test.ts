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
