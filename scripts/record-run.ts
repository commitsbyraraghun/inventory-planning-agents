// Records a run up to the decision and saves it for the page.
// Usage: npm run record -- heatwave        (real AI, needs LLM_API_KEY)
//        npm run record -- heatwave --fake (fixed answers, for building the page only)
import { writeFileSync } from "node:fs";
import { createAgents } from "../lib/agents";
import { advance } from "../lib/coordinator";
import { SEED } from "../lib/data";
import { createModel, modelName } from "../lib/llm";
import type { RecordedRun } from "../lib/recorded";
import { isFinished, newRun } from "../lib/run";
import { fakeAgents } from "../tests/fakes";
import { paced } from "./paced";
import { SCENARIOS, type ScenarioKey } from "./scenarios";

const key = process.argv[2] as ScenarioKey;
const fake = process.argv.includes("--fake");
const scenario = SCENARIOS[key];
if (!scenario) throw new Error(`Pick one of: ${Object.keys(SCENARIOS).join(", ")}`);

const model = fake ? null : paced(createModel());
const agents = !model ? fakeAgents({ assessment: { understood: true, clarifyingQuestion: null, productIds: [...scenario.expected.productIds], locationIds: [...scenario.expected.locationIds], relevantSignalIds: ["SIG01", "SIG07"], summary: "Sample answer from a fake agent." } }) : createAgents(model, SEED);
let state = newRun(crypto.randomUUID(), scenario.request, "recorded");
while (!isFinished(state.stage) && state.stage !== "awaiting_decision") {
  state = await advance(state, agents, SEED);
  console.log(`${state.events.at(-1)?.actor}: ${state.events.at(-1)?.title}`);
}
if (state.stage !== "awaiting_decision") throw new Error(`Run ended as ${state.stage}: ${state.error}. Not saved.`);

const recorded: RecordedRun = {
  key, title: scenario.title, request: scenario.request, state,
  model: fake ? "fake" : modelName(),
  recordedAt: new Date().toISOString(),
};
writeFileSync(`data/recorded/${key}.json`, JSON.stringify(recorded, null, 2) + "\n");
console.log(`Saved data/recorded/${key}.json${model ? ` after ${model.calls} AI calls` : ""}`);
