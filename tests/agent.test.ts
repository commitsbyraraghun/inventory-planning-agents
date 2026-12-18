import { describe, expect, it } from "vitest";
import { z } from "zod";
import { AgentAnswerError, runAgent, type Tool } from "@/lib/agent";
import type { Message, Model } from "@/lib/llm";
import { unsupportedNumbers } from "@/lib/numbers";

const Answer = z.strictObject({ text: z.string() });
const stock: Tool = {
  name: "get_stock", description: "Stock on hand", parameters: z.strictObject({ productId: z.string() }),
  run: ({ productId }) => ({ productId, onHand: 6, daysOfCover: 12.25 }),
};

/** Replies with the scripted tool calls in order and remembers what it was sent. */
function scripted(...turns: ([string, unknown] | null)[]) {
  const seen: Message[][] = [];
  const model: Model = {
    async complete(messages) {
      seen.push([...messages]);
      const turn = turns.shift();
      if (turn === undefined) throw new Error("The script ran out of turns");
      const toolCalls = turn ? [{ id: `call-${seen.length}`, name: turn[0], arguments: JSON.stringify(turn[1]) }] : [];
      return { content: "", toolCalls };
    },
  };
  return { model, seen };
}

const run = (model: Model, check?: (a: { text: string }) => string[]) =>
  runAgent({
    name: "Test agent", model, instructions: "Test", input: { request: "stock?" },
    tools: [stock], requiredTools: ["get_stock"], output: Answer, check,
  });

describe("runAgent", () => {
  it("uses a tool, then returns the checked answer with its trail", async () => {
    const { model } = scripted(["get_stock", { productId: "P004" }], ["submit_answer", { text: "P004 has 6 left" }]);
    const result = await run(model);
    expect(result.answer).toEqual({ text: "P004 has 6 left" });
    expect(result.toolUses).toEqual([{ tool: "get_stock", input: { productId: "P004" }, output: { productId: "P004", onHand: 6, daysOfCover: 12.25 } }]);
    expect(result.rejectedAnswers).toEqual([]);
  });

  it("refuses an answer given before looking at the data", async () => {
    const { model, seen } = scripted(
      ["submit_answer", { text: "Fine" }], ["get_stock", { productId: "P004" }], ["submit_answer", { text: "Fine" }],
    );
    expect((await run(model)).rejectedAnswers).toHaveLength(1);
    expect(JSON.stringify(seen[1].at(-1))).toContain("You must call get_stock first");
  });

  it("sends back an invented number once, then stops the run", async () => {
    const { model } = scripted(
      ["get_stock", { productId: "P004" }], ["submit_answer", { text: "500 left" }], ["submit_answer", { text: "400 left" }],
    );
    await expect(run(model)).rejects.toThrow(AgentAnswerError);
  });

  it("stops after two replies without a tool call", async () => {
    await expect(run(scripted(null, null).model)).rejects.toThrow("unusable answer twice");
  });

  it("applies the agent's own check", async () => {
    const { model } = scripted(
      ["get_stock", { productId: "P004" }], ["submit_answer", { text: "bad" }], ["submit_answer", { text: "good" }],
    );
    const result = await run(model, (a) => (a.text === "bad" ? ["Say good."] : []));
    expect(result.answer.text).toBe("good");
  });

  it("replaces dashes used as punctuation with commas, without a retry", async () => {
    const { model } = scripted(
      ["get_stock", { productId: "P004" }],
      ["submit_answer", { text: "P004 has 6 left—enough for now — so wait – then recheck. Keep P-004-A as is." }],
    );
    const result = await run(model);
    expect(result.answer.text).toBe("P004 has 6 left, enough for now, so wait, then recheck. Keep P-004-A as is.");
    expect(result.rejectedAnswers).toEqual([]);
  });

  it("tells the agent when a tool call is wrong, without stopping", async () => {
    const { model } = scripted(
      ["get_stock", { wrong: 1 }], ["nope", {}], ["get_stock", { productId: "P004" }], ["submit_answer", { text: "ok" }],
    );
    expect((await run(model)).answer.text).toBe("ok");
  });
});

describe("unsupportedNumbers", () => {
  it("accepts data, rounding, dates and identifiers, and reports the rest", () => {
    const evidence = JSON.stringify({ cover: 12.25, value: 4845, date: "2026-07-23" });
    expect(unsupportedNumbers({ a: "P004 at ST04: 12.3 days, $4,845, due 23 July", b: ["12 days"] }, evidence)).toEqual([]);
    expect(unsupportedNumbers({ a: "Save 30% and 999 units" }, evidence)).toEqual([30, 999]);
  });
});
