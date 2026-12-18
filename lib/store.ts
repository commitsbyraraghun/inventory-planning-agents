import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SOURCE_TABLES, type Dataset } from "./data";
import type { RunState } from "./run";

export interface RunStore {
  get(id: string): Promise<RunState | null>;
  /** Saves only if nobody saved since `state` was read. Returns the saved state, or null on a clash. */
  save(state: RunState): Promise<RunState | null>;
  countLiveRunsSince(isoTime: string): Promise<number>;
  loadDataset(): Promise<Dataset>;
}

export function supabaseStore(): RunStore {
  // Created on first use, so the app still starts (with live runs off) before Supabase is set up.
  let client: SupabaseClient | undefined;
  const connect = () =>
    (client ??= createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false },
    }));
  return {
    async get(id) {
      const { data, error } = await connect().from("runs").select("state").eq("id", id).maybeSingle();
      if (error) throw error;
      return (data?.state as RunState) ?? null;
    },
    async save(state) {
      const { data, error } = await connect().rpc("save_run", { p_state: state, p_expected_revision: state.revision });
      if (error) throw error;
      return data ? { ...state, revision: state.revision + 1 } : null;
    },
    async countLiveRunsSince(isoTime) {
      const { count, error } = await connect().from("runs").select("id", { count: "exact", head: true })
        .eq("source", "live").gte("created_at", isoTime);
      if (error) throw error;
      return count ?? 0;
    },
    async loadDataset() {
      const tables = await Promise.all(SOURCE_TABLES.map(async (table) => {
        const { data, error } = await connect().from(table).select("*");
        if (error) throw error;
        return [table, data] as const;
      }));
      return Object.fromEntries(tables) as unknown as Dataset;
    },
  };
}

/** For tests and scripts: same behaviour, kept in memory. */
export function memoryStore(dataset: Dataset): RunStore & { runs: Map<string, RunState & { createdAt: string }> } {
  const runs = new Map<string, RunState & { createdAt: string }>();
  return {
    runs,
    async get(id) {
      const run = runs.get(id);
      if (!run) return null;
      const { createdAt: _createdAt, ...state } = run;
      return structuredClone(state);
    },
    async save(state) {
      const current = runs.get(state.id);
      if ((current?.revision ?? 0) !== state.revision) return null;
      const saved = { ...structuredClone(state), revision: state.revision + 1 };
      runs.set(state.id, { ...saved, createdAt: current?.createdAt ?? new Date().toISOString() });
      return saved;
    },
    async countLiveRunsSince(isoTime) {
      return [...runs.values()].filter((r) => r.source === "live" && r.createdAt >= isoTime).length;
    },
    async loadDataset() {
      return dataset;
    },
  };
}
