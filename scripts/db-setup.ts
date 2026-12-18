// Creates the tables and the save function (safe to run again), then loads Microsoft's seven tables unchanged
// and checks the row counts. Usage: npm run db:setup (needs DATABASE_URL in .env.local).
import { readFileSync } from "node:fs";
import { Pool } from "@neondatabase/serverless";
import { SEED, SOURCE_TABLES } from "../lib/data";
import { seedDatabase } from "../lib/store";

if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL in .env.local first (see .env.example).");

// A pool connection can run the whole schema file at once; the app itself uses single queries over HTTPS.
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
try {
  await pool.query(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
  console.log("schema: OK");
  const result = await seedDatabase({ query: (text, params) => pool.query(text, params) }, SEED);
  for (const table of SOURCE_TABLES) {
    const { loaded, rows } = result[table];
    const expected = SEED[table].length;
    console.log(`${table}: ${rows} rows ${loaded ? "loaded" : "already there"}, ${rows === expected ? "OK" : `EXPECTED ${expected}`}`);
    if (rows !== expected) process.exitCode = 1;
  }
} finally {
  await pool.end();
}
