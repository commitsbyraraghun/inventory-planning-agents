import { json, productionDeps } from "@/lib/deps";
import { stepRun } from "@/lib/service";

export const maxDuration = 60; // one agent step, including its retries

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return json(await stepRun(productionDeps(), (await params).id));
}
