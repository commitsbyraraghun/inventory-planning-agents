import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { SOURCE_TABLES, type Dataset } from "./data";
import type { RunState } from "./run";

type SourceTable = (typeof SOURCE_TABLES)[number];

/** All the store needs from a database: run one statement with $1-style parameters. */
export type Db = { query(text: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }> };

export interface RunStore {
  get(id: string): Promise<RunState | null>;
  /** Saves only if nobody saved since `state` was read. Returns the saved state, or null on a clash. */
  save(state: RunState): Promise<RunState | null>;
  countLiveRunsSince(isoTime: string): Promise<number>;
  loadDataset(): Promise<Dataset>;
}

export function postgresStore(db: Db): RunStore {
  return {
    async get(id) {
      const { rows } = await db.query("select state from runs where id = $1", [id]);
      return (rows[0]?.state as RunState | undefined) ?? null;
    },
    async save(state) {
      const { rows } = await db.query("select save_run($1::jsonb, $2) as saved", [JSON.stringify(state), state.revision]);
      return rows[0]?.saved === true ? { ...state, revision: state.revision + 1 } : null;
    },
    async countLiveRunsSince(isoTime) {
      const { rows } = await db.query(
        "select count(*)::int as n from runs where source = 'live' and created_at >= $1", [isoTime],
      );
      return Number(rows[0]?.n ?? 0);
    },
    async loadDataset() {
      const tables = await Promise.all(
        SOURCE_TABLES.map(async (table) => [table, (await db.query(`select * from ${table}`)).rows] as const),
      );
      return Object.fromEntries(tables) as unknown as Dataset;
    },
  };
}

/** Neon over HTTPS. Connects on first use, so the app still starts (with live runs off) without a database. */
export function neonStore(): RunStore {
  let sql: NeonQueryFunction<false, false> | undefined;
  return postgresStore({
    async query(text, params = []) {
      sql ??= neon(process.env.DATABASE_URL ?? "");
      return { rows: (await sql.query(text, params)) as Record<string, unknown>[] };
    },
  });
}

/**
 * Loads Microsoft's tables unchanged. A table that already has rows is left alone, so this is safe to run again.
 * Returns, per table, whether it was loaded now and how many rows it has afterwards.
 */
export async function seedDatabase(db: Db, dataset: Dataset): Promise<Record<SourceTable, { loaded: boolean; rows: number }>> {
  const count = async (table: SourceTable) =>
    Number((await db.query(`select count(*)::int as n from ${table}`)).rows[0]?.n ?? 0);
  const result = {} as Record<SourceTable, { loaded: boolean; rows: number }>;
  for (const table of SOURCE_TABLES) {
    const empty = (await count(table)) === 0;
    if (empty) {
      // json_populate_recordset matches JSON keys to column names exactly, so values go in unchanged.
      await db.query(`insert into ${table} select * from json_populate_recordset(null::${table}, $1::json)`, [
        JSON.stringify(dataset[table]),
      ]);
    }
    result[table] = { loaded: empty, rows: await count(table) };
  }
  return result;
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
