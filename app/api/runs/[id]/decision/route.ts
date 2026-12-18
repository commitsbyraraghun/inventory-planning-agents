import { json, productionDeps } from "@/lib/deps";
import { decideRun } from "@/lib/service";

export const maxDuration = 60;

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return json(await decideRun(productionDeps(), (await params).id, await request.json().catch(() => null)));
}
