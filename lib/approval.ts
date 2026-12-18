// The approval gate. Pure code, so it also runs in the browser for recorded runs.
import { getLocation, getProduct, type Dataset } from "./data";
import { describeLine } from "./describe";
import { finishPlan, openOrders, type Plan, type PlanLine } from "./planning";
import { withEvent, type RunState } from "./run";

export type Change = { lineId: string; quantity: number };
export type DecisionInput = { version: number; name: string; reason: string } & (
  | { action: "approve" } | { action: "reject" } | { action: "change"; changes: Change[] }
);

const MAX_QUANTITY = 10_000;

export function applyChanges(
  data: Dataset, plan: Plan, changes: Change[],
): { ok: true; plan: Plan; warnings: string[] } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const lines = plan.lines.map((line) => ({ ...line }));
  for (const change of changes) {
    const line = lines.find((l) => l.lineId === change.lineId);
    if (!line) errors.push(`There is no line ${change.lineId}.`);
    else if (!Number.isInteger(change.quantity) || change.quantity < 0 || change.quantity > MAX_QUANTITY) {
      errors.push(`Quantity for ${change.lineId} must be a whole number from 0 to ${MAX_QUANTITY}.`);
    } else {
      line.quantity = change.quantity;
      line.purchaseValue = line.kind === "purchase" ? line.quantity * line.unitCost : 0;
    }
  }
  const kept = lines.filter((l) => l.quantity > 0);

  // A warehouse cannot send more than it has now, or more than it will have once its open order lands.
  for (const from of new Set(kept.map((l) => `${l.productId}|${l.fromId}`))) {
    const [productId, fromId] = from.split("|");
    if (fromId === "null") continue;
    const stock = data.inventory.find((i) => i.productId === productId && i.storeId === fromId)!;
    const moved = (kind: PlanLine["kind"]) => kept
      .filter((l) => l.kind === kind && l.productId === productId && l.fromId === fromId)
      .reduce((total, l) => total + l.quantity, 0);
    const inbound = openOrders(data)
      .filter((o) => !o.overdue && o.productId === productId && o.locationId === fromId)
      .reduce((total, o) => total + o.quantity, 0);
    const where = `${getLocation(data, fromId).city} has ${stock.onHand} ${getProduct(data, productId).name}`;
    if (moved("transfer_now") > stock.onHand) errors.push(`${where}, so it cannot send ${moved("transfer_now")} now.`);
    if (moved("transfer_now") + moved("transfer_later") > stock.onHand + inbound) {
      errors.push(`${where} and ${inbound} on order, so it cannot send ${moved("transfer_now") + moved("transfer_later")} in total.`);
    }
  }
  if (errors.length > 0) return { ok: false, errors };

  const changed = finishPlan(data, plan.strategy, kept, plan.coverTargets);
  const warnings = changed.donorImpact
    .filter((d) => d.after < d.safetyStock)
    .map((d) => `${getLocation(data, d.locationId).city} would drop to ${d.after} ${getProduct(data, d.productId).name}, below its safety stock of ${d.safetyStock}.`);
  if (changed.totals.unitsShort > plan.totals.unitsShort) {
    warnings.push(`Shops would be ${changed.totals.unitsShort} units short before more stock arrives, up from ${plan.totals.unitsShort}.`);
  }
  return { ok: true, plan: changed, warnings };
}

export function decide(
  state: RunState, input: DecisionInput, data: Dataset, at: string,
): { ok: true; state: RunState; warnings: string[] } | { ok: false; message: string } {
  const proposal = state.proposal;
  if (state.stage !== "awaiting_decision" || !proposal) {
    return { ok: false, message: "This run is not waiting for a decision, so nothing was done." };
  }
  if (input.version !== proposal.version) {
    return { ok: false, message: `You answered version ${input.version}, but the current version is ${proposal.version}. Nothing was done.` };
  }
  const name = input.name.trim() || "Not given";
  const reason = input.reason.trim();
  if (input.action !== "approve" && !reason) return { ok: false, message: "Please give a reason." };
  const record = { version: input.version, action: input.action, name, reason, at };

  if (input.action === "reject") {
    const next = { ...state, stage: "completed" as const, outcome: "rejected" as const, decisions: [...state.decisions, record] };
    return { ok: true, warnings: [], state: withEvent(next, { actor: "Planner", title: "Rejected", at, details: record, explanation: `${name} rejected version ${input.version}: ${reason}. Nothing was moved or bought.` }) };
  }

  if (input.action === "change") {
    const result = applyChanges(data, proposal.plan, input.changes);
    if (!result.ok) return { ok: false, message: result.errors.join(" ") };
    const version = proposal.version + 1;
    const next = {
      ...state,
      decisions: [...state.decisions, record],
      proposal: { ...proposal, version, plan: result.plan, changedByPlanner: reason },
    };
    const explanation = `${name} changed the plan (${reason}). This is now version ${version} and needs a fresh approval.` +
      (result.warnings.length ? ` Check: ${result.warnings.join(" ")}` : "");
    return { ok: true, warnings: result.warnings, state: withEvent(next, { actor: "Planner", title: `Changed to version ${version}`, at, details: { record, changes: input.changes, warnings: result.warnings }, explanation }) };
  }

  const prefix = { transfer_now: "SIM-TR", transfer_later: "SIM-TR-SCHED", purchase: "SIM-PO" } as const;
  const results = proposal.plan.lines.map((line, index) => ({
    id: `${prefix[line.kind]}-${state.id.slice(0, 6).toUpperCase()}-${String(index + 1).padStart(2, "0")}`,
    lineId: line.lineId,
    label: `${describeLine(data, line)} (simulated, no real system was changed)`,
  }));
  const next = { ...state, stage: "completed" as const, outcome: "approved" as const, decisions: [...state.decisions, record], results };
  return { ok: true, warnings: [], state: withEvent(next, { actor: "Planner", title: "Approved", at, details: { record, results }, explanation: `${name} approved version ${input.version}. ${results.length} simulated actions were recorded.` }) };
}
