// The only file that talks to the AI provider. Any OpenAI-compatible API works:
// OpenRouter (default), OpenAI itself, or Groq as a free fallback. Choose with environment variables.
import OpenAI, { APIError } from "openai";

export type ToolCall = { id: string; name: string; arguments: string };
export type Message =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string; toolCalls: ToolCall[] }
  | { role: "tool"; toolCallId: string; content: string };
export type ToolSpec = { name: string; description: string; parameters: Record<string, unknown> };

/** The only thing the rest of the app knows about the AI provider. */
export interface Model {
  complete(messages: Message[], tools: ToolSpec[]): Promise<{ content: string; toolCalls: ToolCall[] }>;
}

/**
 * The AI cannot be used right now. "busy": try again shortly; the run is kept and can be resumed.
 * "budget": the key's spending limit is reached or the key is not accepted.
 */
export class ModelUnavailableError extends Error {
  constructor(message: string, readonly reason: "busy" | "budget") {
    super(message);
  }
}

export const modelName = () => process.env.LLM_MODEL ?? "openai/gpt-6-luna";

type Effort = "low" | "medium" | "high";

export function createModel(options: { fetch?: typeof fetch; maxRetries?: number } = {}): Model {
  // Created on first use, so the app still starts (with live runs off) when no key is set.
  let client: OpenAI | undefined;
  const getClient = () =>
    (client ??= new OpenAI({
      apiKey: process.env.LLM_API_KEY,
      baseURL: process.env.LLM_BASE_URL ?? "https://openrouter.ai/api/v1",
      maxRetries: options.maxRetries ?? 2,
      timeout: 25_000,
      fetch: options.fetch,
    }));
  const effort = (process.env.LLM_REASONING_EFFORT ?? "low") as Effort;
  return {
    async complete(messages, tools) {
      try {
        const response = await getClient().chat.completions.create({
          model: modelName(),
          reasoning_effort: effort,
          max_completion_tokens: 4000, // reasoning counts towards this, so keep headroom
          tool_choice: "required",
          tools: tools.map((tool) => ({ type: "function" as const, function: tool })),
          messages: messages.map((m) => {
            if (m.role === "tool") return { role: "tool" as const, tool_call_id: m.toolCallId, content: m.content };
            if (m.role !== "assistant") return m;
            return {
              role: "assistant" as const,
              content: m.content,
              ...(m.toolCalls.length > 0 && {
                tool_calls: m.toolCalls.map((call) => ({
                  id: call.id, type: "function" as const, function: { name: call.name, arguments: call.arguments },
                })),
              }),
            };
          }),
        });
        const reply = response.choices[0]?.message;
        return {
          content: reply?.content ?? "",
          toolCalls: (reply?.tool_calls ?? []).flatMap((call) =>
            call.type === "function" ? [{ id: call.id, name: call.function.name, arguments: call.function.arguments }] : [],
          ),
        };
      } catch (error) {
        if (!(error instanceof APIError)) throw error;
        // Some providers answer 400 when the model writes an unusable tool call. Treat it as a bad answer.
        if (error.status === 400 && /tool/i.test(error.message)) return { content: "", toolCalls: [] };
        if (error.status === 401 || error.status === 402 || error.status === 403) {
          throw new ModelUnavailableError(error.message, "budget");
        }
        if (!error.status || error.status === 408 || error.status === 429 || error.status >= 500) {
          throw new ModelUnavailableError(error.message, "busy");
        }
        throw error;
      }
    },
  };
}
