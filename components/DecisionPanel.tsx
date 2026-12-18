"use client";

import { useState } from "react";
import type { DecisionInput } from "@/lib/approval";
import { describeLine } from "@/lib/describe";
import { getLocation, getProduct, SEED } from "@/lib/data";
import type { RunState } from "@/lib/run";

const money = (n: number) => `$${n.toLocaleString("en-US")}`;
type Submit = (input: DecisionInput | (Omit<DecisionInput, "changes"> & { action: "change"; message: string })) => void;

export function DecisionPanel({ run, busy, live, onDecide }: { run: RunState; busy: boolean; live: boolean; onDecide: Submit }) {
  const proposal = run.proposal!;
  const { plan, text } = proposal;
  const [name, setName] = useState("");
  const [reason, setReason] = useState("");
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const base = { version: proposal.version, name, reason };
  const edited = Object.entries(quantities)
    .filter(([lineId, value]) => value !== "" && Number(value) !== plan.lines.find((l) => l.lineId === lineId)?.quantity)
    .map(([lineId, value]) => ({ lineId, quantity: Number(value) }));

  return (
    <section className="panel decision" aria-labelledby="decision-heading">
      <h2 id="decision-heading">3. Your decision <span className="badge">Version {proposal.version}</span></h2>
      <h3>{text.title}</h3>
      <p>{text.summary}</p>
      {proposal.changedByPlanner && <p className="muted">Changed by the planner: {proposal.changedByPlanner}. The summary above describes version 1; the table is current.</p>}

      <table>
        <caption className="visually-hidden">Proposed actions</caption>
        <thead><tr><th scope="col">Action</th><th scope="col">Arrives by</th><th scope="col">Purchase value</th><th scope="col">Change quantity</th></tr></thead>
        <tbody>
          {plan.lines.map((line) => (
            <tr key={line.lineId}>
              <td>{describeLine(SEED, line)}</td>
              <td>{line.arrivesBy}</td>
              <td>{line.purchaseValue ? money(line.purchaseValue) : "Transfer"}</td>
              <td>
                <label className="visually-hidden" htmlFor={`q-${line.lineId}`}>New quantity for: {describeLine(SEED, line)}</label>
                <input id={`q-${line.lineId}`} type="number" min={0} inputMode="numeric" placeholder={String(line.quantity)} value={quantities[line.lineId] ?? ""} onChange={(e) => setQuantities({ ...quantities, [line.lineId]: e.target.value })} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p><strong>New spend:</strong> {money(plan.totals.purchaseValue)}. Transfer and freight costs are not in the data.</p>

      {(plan.gaps.length > 0 || plan.donorImpact.some((d) => d.after < d.reorderPoint) || proposal.reviewerConcerns.length > 0 || text.decisionsNeeded.length > 0) && (
        <div className="risks">
          <h3>What you are accepting</h3>
          <ul>
            {plan.gaps.map((g) => <li key={`g-${g.productId}-${g.locationId}`}>{getLocation(SEED, g.locationId).city} is {g.shortUnits} {getProduct(SEED, g.productId).name} short of {g.coverNeededDays} days of cover.</li>)}
            {plan.donorImpact.filter((d) => d.after < d.reorderPoint).map((d) => <li key={`d-${d.productId}-${d.locationId}`}>{getLocation(SEED, d.locationId).city} drops from {d.before} to {d.after} {getProduct(SEED, d.productId).name} (reorder point {d.reorderPoint}, safety stock {d.safetyStock}).</li>)}
            {proposal.reviewerConcerns.map((c) => <li key={c}>Reviewer: {c}</li>)}
            {text.decisionsNeeded.map((d) => <li key={d}>{d}</li>)}
          </ul>
        </div>
      )}

      <div className="fields">
        <label>Your name (optional)<input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
        <label>Reason (needed to change or reject)<input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} /></label>
        {live && <label>Or describe a change in your own words<input value={message} maxLength={500} placeholder="Send Portland one more leaf blower from Chicago" onChange={(e) => setMessage(e.target.value)} /></label>}
      </div>
      <div className="actions">
        <button type="button" disabled={busy} onClick={() => onDecide({ ...base, action: "approve" })}>Approve version {proposal.version}</button>
        <button type="button" className="secondary" disabled={busy || (edited.length === 0 && !message)} onClick={() => onDecide(edited.length ? { ...base, action: "change", changes: edited } : { ...base, action: "change", message })}>Change</button>
        <button type="button" className="secondary danger" disabled={busy} onClick={() => onDecide({ ...base, action: "reject" })}>Reject</button>
      </div>
    </section>
  );
}
