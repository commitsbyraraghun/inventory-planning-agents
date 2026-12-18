import { createAgents } from "./agents";
import { createModel } from "./llm";
import type { Deps } from "./service";
import { neonStore } from "./store";

export function productionDeps(): Deps {
  const model = createModel();
  return {
    store: neonStore(),
    agents: (data) => createAgents(model, data),
    liveRunsPerDay: Number(process.env.LIVE_RUNS_PER_DAY ?? 20),
    liveAccessCode: process.env.LIVE_ACCESS_CODE || null,
    newId: () => crypto.randomUUID(),
    now: () => new Date().toISOString(),
  };
}

export const json = (reply: { status: number; body: unknown }) => Response.json(reply.body, { status: reply.status });
