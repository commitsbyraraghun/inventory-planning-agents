import type { RunState } from "@/lib/run";

const money = (n: number) => `$${n.toLocaleString("en-US")}`;

export function Outcome({ run }: { run: RunState }) {
  const lab = run.options?.buy_only.totals;
  const plan = run.proposal?.plan.totals;
  return (
    <section className="arrived" aria-labelledby="outcome-heading">
      <h2 id="outcome-heading">
        {run.outcome === "approved" ? "Approved and recorded" : run.outcome === "rejected" ? "Rejected" : run.stage === "needs_clarification" ? "The line stopped to ask you" : run.stage === "failed" ? "The run stopped safely" : "No action needed"}
      </h2>
      {run.outcome === "approved" && (
        <ul className="results">{run.results.map((r) => <li key={r.id}><code>{r.id}</code> {r.label}</li>)}</ul>
      )}
      {run.outcome === "rejected" && <p>Nothing was moved or bought.</p>}
      {run.outcome === "covered" && <p>Every product in the question has enough stock.</p>}
      {run.stage === "needs_clarification" && <p>The first agent could not tell which products or places you meant, so it asked instead of guessing. Ask again with a product and a place.</p>}
      {run.stage === "failed" && <p>{run.error}</p>}
      {lab && plan && (
        <div className="table-scroll">
          <table className="compare">
            <caption>This plan against the lab&apos;s original rule, which only buys from the supplier</caption>
            <thead><tr><th scope="col"></th><th scope="col" className="num">Lab&apos;s rule</th><th scope="col" className="num">This plan</th></tr></thead>
            <tbody>
              <tr><th scope="row">Units moved now (about 3 days)</th><td className="num">{lab.unitsNow}</td><td className="num">{plan.unitsNow}</td></tr>
              <tr><th scope="row">Units bought from the supplier</th><td className="num">{lab.unitsBought}</td><td className="num">{plan.unitsBought}</td></tr>
              <tr><th scope="row">New spend</th><td className="num">{money(lab.purchaseValue)}</td><td className="num">{money(plan.purchaseValue)}</td></tr>
              <tr><th scope="row">Units shops are short before supply arrives</th><td className="num">{lab.unitsShort}</td><td className="num">{plan.unitsShort}</td></tr>
            </tbody>
          </table>
        </div>
      )}
      <p className="muted">Simulated only. Transfer costs are not in the data, so this is not a claim of savings.</p>
    </section>
  );
}
