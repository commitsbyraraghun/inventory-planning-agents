// One loop that runs any agent: let it call tools, then make it hand over a checked answer.
import { z } from "zod";
import type { Message, Model, ToolSpec } from "./llm";
import { unsupportedNumbers } from "./numbers";

export type Tool = {
  name: string;
  description: string;
  parameters: z.ZodObject;
  run: (args: Record<string, unknown>) => unknown;
};
export type ToolUse = { tool: string; input: unknown; output: unknown };
export type AgentResult<T> = { answer: T; toolUses: ToolUse[]; rejectedAnswers: string[] };

/** The agent failed twice to give a usable answer. The run stops and says so. */
export class AgentAnswerError extends Error {}

const SUBMIT = "submit_answer";
const MAX_TURNS = 8;

/**
 * Every answer is shown to people, and the page uses no dashes as punctuation. An em dash, or an en dash
 * with spaces around it, becomes a comma. Hyphens inside words and ids are left alone.
 */
export function plainDashes<T>(value: T): T {
  if (typeof value === "string") return value.replace(/\s*(?:—|\s–\s)\s*/g, ", ") as T;
  if (Array.isArray(value)) return value.map(plainDashes) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, plainDashes(v)])) as T;
  }
  return value;
}

const spec = (name: string, description: string, schema: z.ZodType): ToolSpec => {
  const { $schema: _ignored, ...parameters } = z.toJSONSchema(schema) as Record<string, unknown>;
  return { name, description, parameters };
};

export async function runAgent<T>(options: {
  name: string;
  model: Model;
  instructions: string;
  input: unknown;
  tools: Tool[];
  requiredTools: string[];
  output: z.ZodType<T>;
  check?: (answer: T) => string[];
}): Promise<AgentResult<T>> {
  const { name, model, tools, requiredTools, output } = options;
  const input = JSON.stringify(options.input);
  const messages: Message[] = [
    { role: "system", content: options.instructions },
    { role: "user", content: input },
  ];
  const specs = [
    ...tools.map((tool) => spec(tool.name, tool.description, tool.parameters)),
    spec(SUBMIT, "Hand over your final answer. Call this once, after using the other tools.", output),
  ];
  const toolUses: ToolUse[] = [];
  const rejectedAnswers: string[] = [];

  const reject = (reason: string) => {
    rejectedAnswers.push(reason);
    if (rejectedAnswers.length > 1) throw new AgentAnswerError(`${name} gave an unusable answer twice: ${reason}`);
    return `Not accepted: ${reason} Correct this and call ${SUBMIT} again.`;
  };

  const problemWith = (raw: string): { answer: T } | { problem: string } => {
    const missing = requiredTools.filter((tool) => !toolUses.some((use) => use.tool === tool));
    if (missing.length > 0) return { problem: `You must call ${missing.join(", ")} first.` };
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      return { problem: "The answer was not valid JSON." };
    }
    const parsed = output.safeParse(plainDashes(json));
    if (!parsed.success) return { problem: z.prettifyError(parsed.error) };
    const problems = options.check?.(parsed.data) ?? [];
    const invented = unsupportedNumbers(parsed.data, input + JSON.stringify(toolUses.map((use) => use.output)));
    if (invented.length > 0) problems.push(`These numbers are not in the data you were given: ${invented.join(", ")}.`);
    return problems.length > 0 ? { problem: problems.join(" ") } : { answer: parsed.data };
  };

  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const reply = await model.complete(messages, specs);
    messages.push({ role: "assistant", content: reply.content, toolCalls: reply.toolCalls });
    if (reply.toolCalls.length === 0) {
      messages.push({ role: "user", content: reject("You must reply with a tool call.") });
      continue;
    }
    for (const call of reply.toolCalls) {
      const respond = (content: string) => messages.push({ role: "tool", toolCallId: call.id, content });
      if (call.name === SUBMIT) {
        const result = problemWith(call.arguments);
        if ("answer" in result) return { answer: result.answer, toolUses, rejectedAnswers };
        respond(reject(result.problem));
        continue;
      }
      const tool = tools.find((t) => t.name === call.name);
      if (!tool) {
        respond(`There is no tool called ${call.name}.`);
        continue;
      }
      try {
        const args = tool.parameters.parse(JSON.parse(call.arguments || "{}")) as Record<string, unknown>;
        const result = tool.run(args);
        toolUses.push({ tool: tool.name, input: args, output: result });
        respond(JSON.stringify(result));
      } catch (error) {
        respond(`That call did not work: ${error instanceof Error ? error.message : "unknown error"}`);
      }
    }
  }
  throw new AgentAnswerError(`${name} did not finish within ${MAX_TURNS} turns.`);
}
