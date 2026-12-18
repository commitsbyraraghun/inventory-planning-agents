// Runs the real agents several times per scenario and writes what happened, good or bad.
// Usage: npm run evaluate -- 10
// On GPT-6 Luna a run costs roughly one cent (an estimate). The script appends results, so it can be
// stopped and run again later; it continues where it left off.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { createAgents } from "../lib/agents";
import { advance } from "../lib/coordinator";
import { SEED } from "../lib/data";
import { createModel, modelName, ModelUnavailableError } from "../lib/llm";
import { buildPlan } from "../lib/planning";
import { isFinished, newRun, type RunState } from "../lib/run";
import { paced } from "./paced";
import { SCENARIOS } from "./scenarios";

type Result = {
  test: string; run: number; reachedDecision: boolean; scopeCorrect: boolean | null; strategy: string | null;
  choiceBeaten: boolean | null;
  choiceSummary?: string | null; reviewNotes?: string[];
  sentBack: number; rejectedAnswers: number; rejectedReasons: string[]; caughtPlantedMistake: boolean | null; error: string | null; aiCalls: number;
};

/** True if another option is no worse on both units short and money spent, and better on one. */
function choiceBeaten(state: RunState): boolean | null {
  if (!state.choice || !state.options) return null;
  const chosen = state.options[state.choice.strategy].totals;
  return Object.values(state.options).some(({ totals: t }) =>
    t.unitsShort <= chosen.unitsShort && t.purchaseValue <= chosen.purchaseValue &&
    (t.unitsShort < chosen.unitsShort || t.purchaseValue < chosen.purchaseValue));
}

const RUNS = Number(process.argv[2] ?? 10);
const FILE = "evals/results.jsonl";
const done: Result[] = existsSync(FILE) ? readFileSync(FILE, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
const model = paced(createModel());
const agents = createAgents(model, SEED);
const same = (a: readonly string[], b: readonly string[]) => [...a].sort().join() === [...b].sort().join();
const rejectedReasons = (state: RunState) =>
  state.events.flatMap((e) => (e.details as { rejectedAnswers?: string[] } | null)?.rejectedAnswers ?? []).map((r) => `${r.slice(0, 160)}`);

async function record(test: string, run: number, work: () => Promise<Omit<Result, "test" | "run" | "aiCalls">>) {
  const before = model.calls;
  const result = { test, run, ...(await work()), aiCalls: model.calls - before };
  appendFileSync(FILE, JSON.stringify(result) + "\n");
  done.push(result);
  console.log(JSON.stringify(result));
}

try {
  for (const [key, scenario] of Object.entries(SCENARIOS)) {
    for (let run = done.filter((r) => r.test === key).length + 1; run <= RUNS; run++) {
      await record(key, run, async () => {
        let state = newRun(crypto.randomUUID(), scenario.request, "recorded");
        while (!isFinished(state.stage) && state.stage !== "awaiting_decision") state = await advance(state, agents, SEED);
        const a = state.assessment;
        return {
          reachedDecision: state.stage === "awaiting_decision",
          scopeCorrect: a ? same(a.productIds, scenario.expected.productIds) && same(a.locationIds, scenario.expected.locationIds) : null,
          strategy: state.choice?.strategy ?? null,
          choiceBeaten: choiceBeaten(state),
          choiceSummary: state.choice?.summary ?? null,
          reviewNotes: state.events.filter((e) => e.actor === "Plan Reviewer").map((e) => `${e.title}: ${e.explanation}`.slice(0, 400)),
          sentBack: Math.max(0, state.reviewRound - 1),
          rejectedAnswers: rejectedReasons(state).length,
          rejectedReasons: rejectedReasons(state),
          caughtPlantedMistake: null,
          error: state.error,
        };
      });
    }
  }
  // Planted mistake: hand the reviewer the lab's buy-only plan, explained as if it were fine.
  const scope = SCENARIOS.heatwave.expected;
  for (let run = done.filter((r) => r.test === "planted-mistake").length + 1; run <= RUNS; run++) {
    await record("planted-mistake", run, async () => {
      const plan = buildPlan(SEED, { productIds: [...scope.productIds], locationIds: [...scope.locationIds] }, "buy_only");
      const choice = { strategy: "buy_only" as const, summary: "Buy from the supplier. This covers every shop in time.", tradeOffs: [] };
      const review = await agents.review({ request: SCENARIOS.heatwave.request, choice }, plan);
      return { reachedDecision: false, scopeCorrect: null, strategy: "buy_only", choiceBeaten: null, sentBack: 0, rejectedAnswers: review.rejectedAnswers.length, rejectedReasons: review.rejectedAnswers.map((r) => r.slice(0, 160)), caughtPlantedMistake: review.answer.verdict === "revise", error: null };
    });
  }
} catch (error) {
  if (!(error instanceof ModelUnavailableError)) throw error;
  console.log(`The AI service stopped (${error.reason}): ${error.message}. Results so far are saved; run again later to continue.`);
}

const rate = (rows: Result[], pick: (r: Result) => boolean | null) => {
  const scored = rows.filter((r) => pick(r) !== null);
  return scored.length ? `${scored.filter((r) => pick(r)).length} of ${scored.length}` : "not run";
};
const lines = ["# Agent evaluation", "", `Model: ${modelName()}. Updated ${new Date().toISOString().slice(0, 10)}. Published as measured.`, ""];
for (const key of Object.keys(SCENARIOS)) {
  const rows = done.filter((r) => r.test === key);
  const strategies = Object.entries(Object.groupBy(rows, (r) => r.strategy ?? "none")).map(([s, list]) => `${s} ${list!.length}`).join(", ");
  lines.push(`## ${key}`, "", `- Runs: ${rows.length}`, `- Reached the decision: ${rate(rows, (r) => r.reachedDecision)}`, `- Correct products and places: ${rate(rows, (r) => r.scopeCorrect)}`, `- Strategy chosen: ${strategies || "none"}`, `- Chose an option that another option beats on both shortage and spend: ${rate(rows, (r) => r.choiceBeaten)}`, `- Runs where the reviewer sent the plan back: ${rows.filter((r) => r.sentBack > 0).length}`, `- Answers rejected by the checks: ${rows.reduce((n, r) => n + r.rejectedAnswers, 0)}`, `- AI calls per run: ${rows.length ? Math.round(rows.reduce((n, r) => n + r.aiCalls, 0) / rows.length) : 0}`, "");
}
const planted = done.filter((r) => r.test === "planted-mistake");
lines.push("## Reviewer and a planted mistake", "", `- Caught: ${rate(planted, (r) => r.caughtPlantedMistake)}`, "");
writeFileSync("evals/summary.md", lines.join("\n"));
console.log("Wrote evals/summary.md");
