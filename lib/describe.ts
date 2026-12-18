import { getLocation, getProduct, type Dataset } from "./data";
import type { PlanLine } from "./planning";

/** One line of a plan in plain English, e.g. "Move 14 Leaf Blower X2 from Chicago to Seattle now". */
export function describeLine(data: Dataset, line: PlanLine): string {
  const product = getProduct(data, line.productId).name;
  const to = getLocation(data, line.toId).city;
  if (line.kind === "purchase") return `Buy ${line.quantity} ${product} for ${to}`;
  const from = getLocation(data, line.fromId!).city;
  const when = line.kind === "transfer_now" ? "now" : "when the open order lands";
  return `Move ${line.quantity} ${product} from ${from} to ${to} ${when}`;
}
