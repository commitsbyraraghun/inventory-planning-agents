import type { RunState } from "@/lib/run";

const money = (n: number) => `$${n.toLocaleString("en-US")}`;

export function Outcome({ run }: { run: RunState }) {
  const lab = run.options?.buy_only.totals;
  const plan = run.proposal?.plan.totals;
  return (
    <section className="panel outcome" aria-labelledby="outcome-heading">
      <h2 id="outcome-heading">4. What happened</h2>
      {run.outcome === "approved" && (
        <ul>{run.results.map((r) => <li key={r.id}><code>{r.id}</code> {r.label}</li>)}</ul>
      )}
      {run.outcome === "rejected" && <p>Rejected. Nothing was moved or bought.</p>}
      {run.outcome === "covered" && <p>No action needed.</p>}
      {run.stage === "failed" && <p>The run stopped safely: {run.error}</p>}
      {lab && plan && (
        <table>
          <caption>Compared with the lab&apos;s rule</caption>
          <thead><tr><th scope="col"></th><th scope="col">Lab&apos;s rule</th><th scope="col">This plan</th></tr></thead>
          <tbody>
            <tr><th scope="row">Units moved now (about 3 days)</th><td>{lab.unitsNow}</td><td>{plan.unitsNow}</td></tr>
            <tr><th scope="row">Units bought from the supplier</th><td>{lab.unitsBought}</td><td>{plan.unitsBought}</td></tr>
            <tr><th scope="row">New spend</th><td>{money(lab.purchaseValue)}</td><td>{money(plan.purchaseValue)}</td></tr>
            <tr><th scope="row">Units shops are short before supply arrives</th><td>{lab.unitsShort}</td><td>{plan.unitsShort}</td></tr>
          </tbody>
        </table>
      )}
      <p className="muted">Simulated only. Transfer costs are not in the data, so this is not a claim of savings.</p>
    </section>
  );
}
