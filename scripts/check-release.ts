// Run before sharing the link. Fails if the page would show fake answers.
import { readFileSync } from "node:fs";
import type { RecordedRun } from "../lib/recorded";

let failed = false;
for (const key of ["heatwave", "all-locations"]) {
  const run = JSON.parse(readFileSync(`data/recorded/${key}.json`, "utf8")) as RecordedRun;
  const problems = [
    run.model === "fake" && "recorded with fake agents",
    run.state.stage !== "awaiting_decision" && `stage is ${run.state.stage}`,
  ].filter(Boolean);
  console.log(`${key}: ${problems.length ? problems.join(", ") : "OK"}`);
  failed ||= problems.length > 0;
}
if (failed) process.exit(1);
