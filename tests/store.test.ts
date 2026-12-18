// Runs the real schema on PGlite, a Postgres engine inside Node, so no database account is needed.
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";
import { SEED, SOURCE_TABLES } from "@/lib/data";
import { newRun, withEvent, type RunState } from "@/lib/run";
import { postgresStore, seedDatabase, type Db } from "@/lib/store";

const schema = readFileSync("db/schema.sql", "utf8");
let pg: PGlite;
let db: Db;

beforeEach(async () => {
  pg = new PGlite();
  await pg.exec(schema);
  db = { query: async (text, params) => ({ rows: (await pg.query(text, params)).rows as Record<string, unknown>[] }) };
});

/** Rows compared regardless of row order and key order. */
const canonical = (rows: object[]) =>
  rows.map((row) => JSON.stringify(Object.fromEntries(Object.entries(row).sort()))).sort();

const event = (title: string) => ({ actor: "Coordinator" as const, title, explanation: "e", details: null, at: "2026-07-13T08:00:00Z" });

describe("database", () => {
  it("can apply the schema again without errors", async () => {
    await expect(pg.exec(schema)).resolves.toBeDefined();
  });

  it("loads Microsoft's data unchanged, and skips tables that already have rows", async () => {
    const first = await seedDatabase(db, SEED);
    expect(Object.values(first).every((t) => t.loaded)).toBe(true);
    const loaded = await postgresStore(db).loadDataset();
    for (const table of SOURCE_TABLES) {
      expect(canonical(loaded[table]), table).toEqual(canonical(SEED[table]));
      expect(first[table].rows).toBe(SEED[table].length);
    }
    const second = await seedDatabase(db, SEED);
    expect(Object.values(second).some((t) => t.loaded)).toBe(false);
  });

  it("saves a run step by step and refuses a stale save", async () => {
    const store = postgresStore(db);
    const first = await store.save(withEvent(newRun("11111111-1111-4111-8111-111111111111", "Heatwave", "live"), event("Received")));
    expect(first?.revision).toBe(1);
    expect(await store.get(first!.id)).toEqual(first);

    const second = await store.save(withEvent(first!, event("Sent to optimisation")));
    expect(second?.revision).toBe(2);
    expect(await store.save(withEvent(first!, event("Late writer")))).toBeNull();

    const saved = (await store.get(first!.id)) as RunState;
    expect(saved.events.map((e) => e.title)).toEqual(["Received", "Sent to optimisation"]);
    const { rows } = await db.query("select count(*)::int as n from run_events where run_id = $1", [first!.id]);
    expect(rows[0].n).toBe(2);
  });

  it("counts only live runs since a given time", async () => {
    const store = postgresStore(db);
    await store.save(newRun("22222222-2222-4222-8222-222222222222", "one", "live"));
    await store.save(newRun("33333333-3333-4333-8333-333333333333", "two", "recorded"));
    expect(await store.countLiveRunsSince("2000-01-01T00:00:00Z")).toBe(1);
    expect(await store.countLiveRunsSince("2999-01-01T00:00:00Z")).toBe(0);
  });
});
