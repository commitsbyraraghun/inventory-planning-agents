import { json, productionDeps } from "@/lib/deps";
import { createRun } from "@/lib/service";

export async function POST(request: Request) {
  return json(await createRun(productionDeps(), await request.json().catch(() => null)));
}
