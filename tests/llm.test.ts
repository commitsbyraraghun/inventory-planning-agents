import { afterEach, describe, expect, it, vi } from "vitest";
import { createModel, ModelUnavailableError } from "@/lib/llm";

afterEach(() => vi.unstubAllEnvs());

/** Stands in for the provider: records the request and answers with a fixed status and body. */
function provider(status: number, body: unknown) {
  const requests: Record<string, unknown>[] = [];
  const fetch = (async (_url: string, init: RequestInit) => {
    requests.push(JSON.parse(String(init.body)));
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  }) as typeof globalThis.fetch;
  return { requests, model: createModel({ fetch, maxRetries: 0 }) };
}

const reply = {
  id: "r1", object: "chat.completion", created: 0, model: "m",
  choices: [{
    index: 0, finish_reason: "tool_calls",
    message: { role: "assistant", content: null, tool_calls: [{ id: "c1", type: "function", function: { name: "get_signals", arguments: "{}" } }] },
  }],
};
const tool = { name: "get_signals", description: "Signals", parameters: { type: "object", properties: {} } };

describe("createModel", () => {
  it("asks the configured model for a tool call and returns it", async () => {
    vi.stubEnv("LLM_API_KEY", "test-key");
    vi.stubEnv("LLM_MODEL", "openai/gpt-6-luna");
    const { model, requests } = provider(200, reply);
    const result = await model.complete([{ role: "user", content: "hi" }], [tool]);
    expect(result).toEqual({ content: "", toolCalls: [{ id: "c1", name: "get_signals", arguments: "{}" }] });
    expect(requests[0]).toMatchObject({ model: "openai/gpt-6-luna", tool_choice: "required", reasoning_effort: "low" });
  });

  it("reports a spent budget, so the app can say so", async () => {
    vi.stubEnv("LLM_API_KEY", "test-key");
    const { model } = provider(403, { error: { message: "Key limit exceeded" } });
    await expect(model.complete([], [tool])).rejects.toMatchObject({ reason: "budget" });
  });

  it("reports a busy provider, so the run can be resumed", async () => {
    vi.stubEnv("LLM_API_KEY", "test-key");
    const { model } = provider(429, { error: { message: "Rate limited" } });
    await expect(model.complete([], [tool])).rejects.toBeInstanceOf(ModelUnavailableError);
  });

  it("treats an unusable tool call as a bad answer, not a crash", async () => {
    vi.stubEnv("LLM_API_KEY", "test-key");
    const { model } = provider(400, { error: { message: "Invalid tool call generated" } });
    expect(await model.complete([], [tool])).toEqual({ content: "", toolCalls: [] });
  });
});
