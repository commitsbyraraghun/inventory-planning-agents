export const metadata = { title: "How it works | Agentic Inventory Planning" };

export default function HowItWorks() {
  return (
    <article className="prose">
      <h1>How it works</h1>
      <p>
        I rebuilt Microsoft&apos;s Agentic Inventory Planning lab as a working app, then redesigned the workflow behind it.
        This page explains what I changed, why, and how I would take it to production.
      </p>

      <h2>The workflow, before and after</h2>
      <table>
        <thead><tr><th scope="col"></th><th scope="col">Lab version</th><th scope="col">This version</th></tr></thead>
        <tbody>
          <tr><th scope="row">Flow</th><td>Three agents in a fixed line</td><td>A coordinator in code routes between four agents and the planner</td></tr>
          <tr><th scope="row">Options considered</th><td>Buy from the supplier</td><td>Move stock now, use open orders, buy only what is missing</td></tr>
          <tr><th scope="row">Arithmetic</th><td>Done by the AI</td><td>Done in tested code. The AI chooses and explains</td></tr>
          <tr><th scope="row">Checks</th><td>None</td><td>A reviewer agent challenges the plan; code rejects invented numbers</td></tr>
          <tr><th scope="row">Approval</th><td>Typed YES in a chat</td><td>Approval of an exact version; changes create a new version</td></tr>
        </tbody>
      </table>

      <h2>What the redesign found</h2>
      <p>
        In the heatwave scenario, the lab&apos;s rule buys $6,150 of tools from a supplier that needs 18 to 21 days. Seattle runs out
        of leaf blowers in 6. Zava already owns the stock: it is in the Chicago and Dallas warehouses, and 150 more leaf blowers are
        already on order. Moving stock covers the shops within days, with no new purchase. The data has no transfer costs, so I do not
        claim a saving.
      </p>

      <h2>Why four agents, and what is not an agent</h2>
      <ul>
        <li><strong>Demand Sensing</strong> turns a loose request into products, places and relevant signals.</li>
        <li><strong>Inventory Optimisation</strong> chooses between options the calculator produces, and explains the trade-off.</li>
        <li><strong>Plan Reviewer</strong> looks for what the plan missed, such as relying on a delayed supplier. It can send the plan back once.</li>
        <li><strong>Replenishment Action</strong> writes the proposal and turns a planner&apos;s plain-English change into exact quantities.</li>
      </ul>
      <p>
        The routing, all arithmetic, the approval gate and submission are ordinary code. Agents add value where judgement and language
        are needed. Where the answer must be exact and repeatable, code is cheaper, faster and testable.
      </p>

      <h2>When things go wrong</h2>
      <ul>
        <li>An agent that gives a malformed answer, or a number not in its data, gets one retry. Then the run stops and says so.</li>
        <li>If the AI service is busy, the run is saved and can be resumed.</li>
        <li>An order that is past its expected date is not counted, and is flagged for a person.</li>
        <li>Approving an old version, or approving twice, does nothing.</li>
      </ul>

      <h2>Success measures I would propose</h2>
      <p>These are targets for a pilot, not results.</p>
      <ul>
        <li>Share of proposals approved without change</li>
        <li>Time from signal to approved action</li>
        <li>Stockouts in exposed shops compared with the same period last season</li>
        <li>Share of runs where the reviewer caught a real problem</li>
      </ul>
      <p>
        What I measured in this demo, on GPT-6 Luna: in 20 runs, every one reached the decision with the right products and places,
        and 1 chose an option that another option beats on both shortage and spend. The reviewer caught a deliberately bad plan in 10
        of 10 runs.{" "}
        <a href="https://github.com/commitsbyraraghun/inventory-planning-agents/blob/main/evals/summary.md">Full results</a>.
      </p>

      <h2>Taking it to production</h2>
      <ul>
        <li><strong>Release checks:</strong> the planning rules pass their answer key; each scenario passes its agent tests; a planner signs off a pilot.</li>
        <li><strong>Handover:</strong> monitor failed runs, reviewer send-backs, approval rates and AI cost; name an owner for the rules and one for the agents; agree when to switch it off.</li>
        <li><strong>Before real orders:</strong> connect to the ERP through an approved interface, add spend limits and decide who may approve what.</li>
      </ul>

      <h2>Where this pattern could go next</h2>
      <p>
        My view, not knowledge of any company&apos;s processes: the same pattern suits spare parts, where items sell slowly, lead
        times are long and a missing part can stop a ship or a plant. There the reviewer would check installed base and criticality,
        and transfers between warehouses matter even more.
      </p>

      <h2>Credits and limits</h2>
      <p>
        Scenario and data: Microsoft&apos;s Agentic Inventory Planning MicroHack (MIT licence). Zava is fictional, there are only six
        weeks of sales, and nothing here is a real order. Built with AI assistance; the design decisions and rules are mine.
        <a href="https://github.com/microsoft/MicroHack/tree/main/03-Azure/01-04-AI/02_Inventory_Planning_Fabric"> Source lab</a>.
      </p>
    </article>
  );
}
