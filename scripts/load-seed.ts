// Loads Microsoft's seven tables into Supabase unchanged, then checks the row counts.
import { createClient } from "@supabase/supabase-js";
import { SEED, SOURCE_TABLES } from "../lib/data";

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

for (const table of SOURCE_TABLES) {
  const { count } = await db.from(table).select("*", { count: "exact", head: true });
  if (count) {
    console.log(`${table}: already has ${count} rows, skipped`);
    continue;
  }
  const { error } = await db.from(table).insert(SEED[table] as object[]);
  if (error) throw new Error(`${table}: ${error.message}`);
}
for (const table of SOURCE_TABLES) {
  const { count, error } = await db.from(table).select("*", { count: "exact", head: true });
  if (error) throw error;
  const expected = SEED[table].length;
  console.log(`${table}: ${count} rows ${count === expected ? "OK" : `EXPECTED ${expected}`}`);
  if (count !== expected) process.exitCode = 1;
}
