"use client";

import { useState } from "react";
import type { DecisionInput } from "@/lib/approval";
import { describeLine } from "@/lib/describe";
import { getLocation, getProduct, SEED } from "@/lib/data";
import type { PlanLine } from "@/lib/planning";
import type { RunState } from "@/lib/run";

const money = (n: number) => `$${n.toLocaleString("en-US")}`;
const DAY = 86_400_000;
const shortDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const KIND: Record<PlanLine["kind"], string> = { transfer_now: "Move now", transfer_later: "Move after the open order lands", purchase: "Buy" };
type Submit = (input: DecisionInput | (Omit<DecisionInput, "changes"> & { action: "change"; message: string })) => void;

/** The plan's arrival dates on a measured day scale, starting at the planning date. */
function DayScale({ asOf, lines }: { asOf: string; lines: PlanLine[] }) {
  const start = Date.parse(asOf);
  const dates = [...new Set(lines.map((l) => l.arrivesBy))].sort();
  const end = Math.max(start + 7 * DAY, ...dates.map((d) => Date.parse(d)));
  const span = (end - start) / DAY;
  const at = (iso: string) => `${((Date.parse(iso) - start) / DAY / span) * 100}%`;
  const units = (d: string) => lines.filter((l) => l.arrivesBy === d).reduce((n, l) => n + l.quantity, 0);
  return (
    <figure className="day-scale">
      <div className="scale" style={{ "--days": span } as React.CSSProperties}>
        <span className="tick today" style={{ left: "0%" }}><b>{shortDate(asOf)}</b> today</span>
        {dates.map((d) => (
          <span key={d} className="tick" style={{ left: at(d) }}>
            <b>{shortDate(d)}</b> {units(d)} units
          </span>
        ))}
      </div>
      <figcaption>Arrivals on a day scale, {Math.round(span)} days from the planning date.</figcaption>
    </figure>
  );
}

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
  const risks = [
    ...plan.gaps.map((g) => `${getLocation(SEED, g.locationId).city} is ${g.shortUnits} ${getProduct(SEED, g.productId).name} short of ${g.coverNeededDays} days of cover.`),
    ...plan.donorImpact.filter((d) => d.after < d.reorderPoint).map((d) => `${getLocation(SEED, d.locationId).city} drops from ${d.before} to ${d.after} ${getProduct(SEED, d.productId).name} (reorder point ${d.reorderPoint}, safety stock ${d.safetyStock}).`),
    ...proposal.reviewerConcerns.map((c) => `Reviewer: ${c}`),
    ...text.decisionsNeeded,
  ];

  return (
    <section className="terminus" aria-labelledby="decision-heading">
      <div className="terminus-head">
        <h2 id="decision-heading">Your decision</h2>
        <span className="version">Version {proposal.version}</span>
      </div>
      <h3 className="proposal-title">{text.title}</h3>
      <p className="proposal-summary">{text.summary}</p>
      {proposal.changedByPlanner && <p className="muted">Changed by the planner: {proposal.changedByPlanner}. The summary above describes version 1; the timetable is current.</p>}

      <DayScale asOf={plan.asOf} lines={plan.lines} />

      <div className="table-scroll">
        <table className="timetable">
          <caption>Proposed moves and purchases. Type a new quantity to change a line.</caption>
          <thead>
            <tr><th scope="col">Action</th><th scope="col">Product</th><th scope="col">From</th><th scope="col">To</th><th scope="col">Arrives</th><th scope="col" className="num">Spend</th><th scope="col" className="num">Units</th></tr>
          </thead>
          <tbody>
            {plan.lines.map((line) => (
              <tr key={line.lineId} className={`kind-${line.kind}`}>
                <td data-label="Action">{KIND[line.kind]}</td>
                <td data-label="Product">{getProduct(SEED, line.productId).name}</td>
                <td data-label="From">{line.fromId ? getLocation(SEED, line.fromId).city : "Supplier"}</td>
                <td data-label="To">{getLocation(SEED, line.toId).city}</td>
                <td className="num" data-label="Arrives">{shortDate(line.arrivesBy)}</td>
                <td className="num" data-label="Spend">{line.purchaseValue ? money(line.purchaseValue) : "None"}</td>
                <td className="num" data-label="Units">
                  <label className="visually-hidden" htmlFor={`q-${line.lineId}`}>New quantity for: {describeLine(SEED, line)}</label>
                  <input id={`q-${line.lineId}`} type="number" min={0} inputMode="numeric" value={quantities[line.lineId] ?? String(line.quantity)} onChange={(e) => setQuantities({ ...quantities, [line.lineId]: e.target.value })} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="spend"><strong>New spend: {money(plan.totals.purchaseValue)}.</strong> Transfer and freight costs are not in the data.</p>

      {risks.length > 0 && (
        <div className="accepting">
          <h3>What you are accepting</h3>
          <ul>{risks.map((r) => <li key={r}>{r}</li>)}</ul>
        </div>
      )}

      <div className="fields">
        <label>Your name (optional)<input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
        <label>Reason (needed to change or reject)<input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} /></label>
        {live && <label className="wide">Or describe a change in your own words<input value={message} maxLength={500} placeholder="Send Portland one more leaf blower from Chicago" onChange={(e) => setMessage(e.target.value)} /></label>}
      </div>
      <div className="actions">
        <button type="button" className="primary approve" disabled={busy} onClick={() => onDecide({ ...base, action: "approve" })}>Approve version {proposal.version}</button>
        <button type="button" className="secondary" disabled={busy || (edited.length === 0 && !message)} onClick={() => onDecide(edited.length ? { ...base, action: "change", changes: edited } : { ...base, action: "change", message })}>Make version {proposal.version + 1}</button>
        <button type="button" className="secondary reject" disabled={busy} onClick={() => onDecide({ ...base, action: "reject" })}>Reject</button>
      </div>
    </section>
  );
}
