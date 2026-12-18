import { json, productionDeps } from "@/lib/deps";
import { getRun } from "@/lib/service";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  return json(await getRun(productionDeps(), (await params).id));
}
