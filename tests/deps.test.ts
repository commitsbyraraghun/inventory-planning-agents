import { afterEach, describe, expect, it, vi } from "vitest";
import { productionDeps } from "@/lib/deps";
import { createRun } from "@/lib/service";

afterEach(() => vi.unstubAllEnvs());

describe("productionDeps", () => {
  it("refuses live runs politely when no keys or access code are set", async () => {
    for (const name of ["LLM_API_KEY", "OPENAI_API_KEY", "NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "LIVE_ACCESS_CODE"]) {
      vi.stubEnv(name, "");
    }
    const reply = await createRun(productionDeps(), { request: "Heatwave", accessCode: "x" });
    expect(reply.status).toBe(403);
    expect(reply.body.message).toContain("switched off");
  });
});
