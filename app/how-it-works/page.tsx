import Link from "next/link";

export const metadata = { title: "How it works | Agentic Inventory Planning" };

const AGENTS = [
  {
    id: "sense", name: "Demand Sensing", nick: "The listener", role: "Works out what you are asking about.",
    gets: "Your question, the product catalogue, stock levels and market signals such as weather and supplier news.",
    gives: "The products and places that need attention, and how urgent each one is.",
    limit: "If the question is unclear, it asks you instead of guessing.",
  },
  {
    id: "optimise", name: "Inventory Optimisation", nick: "The decision maker", role: "Picks the best of three costed plans.",
    gets: "Three ready-made plans from the calculator, each with exact quantities, spend and shortfall.",
    gives: "One chosen plan and a short reason, including the trade-off.",
    limit: "Cannot change a quantity or invent a fourth plan.",
  },
  {
    id: "review", name: "Plan Reviewer", nick: "The critic", role: "Looks for what the choice missed.",
    gets: "The chosen plan line by line, plus suppliers and open orders.",
    gives: "A pass, or the plan sent back with concerns. It can send it back once.",
    limit: "Only pushes back on real problems the plan does not already admit.",
  },
  {
    id: "draft", name: "Replenishment Action", nick: "The writer", role: "Turns the plan into a proposal a planner can read.",
    gets: "Every line of the final plan.",
    gives: "A title, a summary and the risks you are accepting. In live runs it also turns a plain-English change into exact quantities.",
    limit: "Every number it writes is checked against the plan.",
  },
];

export default function HowItWorks() {
  return (
    <article className="guide">
      <header className="guide-head">
        <h1>How it works</h1>
        <p className="lede">
          I rebuilt Microsoft&apos;s Agentic Inventory Planning lab as a working app, then redesigned the workflow behind it.
          This page explains who does what, what I changed and why, and how I would take it to production.
        </p>
        <Link href="/" className="text-link">Back to the line and watch a run</Link>
      </header>

      <section aria-labelledby="agents-heading">
        <h2 id="agents-heading">The four agents</h2>
        <p>Each agent has one job. None of them can do maths, change a number or order anything. They can only read and write.</p>
        <ol className="agent-line">
          {AGENTS.map((a) => (
            <li key={a.id} className={`agent-stop station-${a.id}`}>
              <span className="marker" aria-hidden="true" />
              <div>
                <h3>{a.name} <span className="nick">{a.nick}</span></h3>
                <p className="role">{a.role}</p>
                <dl>
                  <dt>Gets</dt><dd>{a.gets}</dd>
                  <dt>Gives back</dt><dd>{a.gives}</dd>
                  <dt>Limit</dt><dd>{a.limit}</dd>
                </dl>
              </div>
            </li>
          ))}
          <li className="agent-stop station-decide">
            <span className="marker" aria-hidden="true" />
            <div>
              <h3>You <span className="nick">The terminus</span></h3>
              <p className="role">Approve the plan, change a quantity, or reject it with a reason. Changing a quantity makes a new version, and only an exact version can be approved.</p>
            </div>
          </li>
        </ol>
      </section>

      <section aria-labelledby="code-heading">
        <h2 id="code-heading">What is not an agent</h2>
        <ul className="plain-list">
          <li><strong>The coordinator</strong> decides which step runs next and saves progress, so every run follows the same route.</li>
          <li><strong>The calculator</strong> builds every quantity and cost, so the numbers are exact and tested against an answer key.</li>
          <li><strong>The checks</strong> reject an answer with a malformed shape, an unknown id or a number that is not in the agent&apos;s data.</li>
        </ul>
        <p>Agents add value where judgement and language are needed. Where the answer must be exact and repeatable, code is cheaper, faster and testable.</p>
      </section>

      <section aria-labelledby="before-heading">
        <h2 id="before-heading">The workflow, before and after</h2>
        <div className="table-scroll">
          <table className="compare">
            <thead><tr><th scope="col"></th><th scope="col">Lab version</th><th scope="col">This version</th></tr></thead>
            <tbody>
              <tr><th scope="row">Flow</th><td>Three agents in a fixed line</td><td>A coordinator in code routes between four agents and the planner</td></tr>
              <tr><th scope="row">Options considered</th><td>Buy from the supplier</td><td>Move stock now, use open orders, buy only what is missing</td></tr>
              <tr><th scope="row">Arithmetic</th><td>Done by the AI</td><td>Done in tested code. The AI chooses and explains</td></tr>
              <tr><th scope="row">Checks</th><td>None</td><td>A reviewer agent challenges the plan; code rejects invented numbers</td></tr>
              <tr><th scope="row">Approval</th><td>Typed YES in a chat</td><td>Approval of an exact version; changes create a new version</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="found-heading">
        <h2 id="found-heading">What the redesign found</h2>
        <p>
          In the heatwave scenario, Seattle runs out of leaf blowers in 6 days, but a new supplier order takes 18 to 21 days. Zava
          already owns the stock: it is in the Chicago and Dallas warehouses, and 150 more leaf blowers are already on order. The
          calculator builds three plans:
        </p>
        <div className="table-scroll">
          <table className="compare">
            <thead><tr><th scope="col">Plan</th><th scope="col" className="num">New spend</th><th scope="col" className="num">Units short before supply arrives</th></tr></thead>
            <tbody>
              <tr><th scope="row">Move stock and wait for the open order</th><td className="num">$0</td><td className="num">1</td></tr>
              <tr><th scope="row">Move stock and buy the rest</th><td className="num">$7,695</td><td className="num">3</td></tr>
              <tr><th scope="row">Only buy (the lab&apos;s rule)</th><td className="num">$6,150</td><td className="num">44</td></tr>
            </tbody>
          </table>
        </div>
        <p>Buying more does not help: a new order takes longer than the open one, and it comes from the same delayed supplier. The data has no transfer costs, so I do not claim a saving.</p>
      </section>

      <section aria-labelledby="measured-heading">
        <h2 id="measured-heading">What I measured</h2>
        <p>Ten runs of each scenario plus ten runs of a reviewer test, on GPT-6 Luna.</p>
        <div className="table-scroll">
          <table className="compare">
            <thead><tr><th scope="col">Check</th><th scope="col" className="num">Result</th></tr></thead>
            <tbody>
              <tr><th scope="row">Reached the decision with the right products and places</th><td className="num">20 of 20 runs</td></tr>
              <tr><th scope="row">Reviewer caught a deliberately bad plan</th><td className="num">10 of 10 runs</td></tr>
              <tr><th scope="row">Chose a plan another plan beats on both shortage and spend</th><td className="num">1 of 20 runs</td></tr>
              <tr><th scope="row">Answers the checks sent back, all for invented numbers</th><td className="num">2, both fixed on the retry</td></tr>
            </tbody>
          </table>
        </div>
        <p>
          Every change to the agents was measured before and after. Three fixes to what the agents are shown took those poor choices
          from 3 of 4 runs to 0 of 4 in a two-run check.
        </p>
      </section>

      <section aria-labelledby="wrong-heading">
        <h2 id="wrong-heading">When things go wrong</h2>
        <ul className="plain-list">
          <li>An agent that gives a malformed answer, or a number not in its data, gets one retry. Then the run stops and says so.</li>
          <li>If the AI service is busy, the run is saved and can be resumed.</li>
          <li>An order that is past its expected date is not counted, and is flagged for a person.</li>
          <li>Approving an old version, or approving twice, does nothing.</li>
        </ul>
      </section>

      <section aria-labelledby="pilot-heading">
        <h2 id="pilot-heading">Success measures I would propose</h2>
        <p>These are targets for a pilot, not results.</p>
        <ul className="plain-list">
          <li>Share of proposals approved without change</li>
          <li>Time from signal to approved action</li>
          <li>Stockouts in exposed shops compared with the same period last season</li>
          <li>Share of runs where the reviewer caught a real problem</li>
        </ul>
      </section>

      <section aria-labelledby="prod-heading">
        <h2 id="prod-heading">Taking it to production</h2>
        <ul className="plain-list">
          <li><strong>Release checks:</strong> the planning rules pass their answer key; each scenario passes its agent tests; a planner signs off a pilot.</li>
          <li><strong>Handover:</strong> monitor failed runs, reviewer send-backs, approval rates and AI cost; name an owner for the rules and one for the agents; agree when to switch it off.</li>
          <li><strong>Before real orders:</strong> connect to the ERP through an approved interface, add spend limits and decide who may approve what.</li>
        </ul>
      </section>

      <section aria-labelledby="next-heading">
        <h2 id="next-heading">Where this pattern could go next</h2>
        <p>
          My view, not knowledge of any company&apos;s processes: the same pattern suits spare parts, where items sell slowly, lead
          times are long and a missing part can stop a ship or a plant. There the reviewer would check installed base and criticality,
          and transfers between warehouses matter even more.
        </p>
      </section>

      <section aria-labelledby="credits-heading">
        <h2 id="credits-heading">Credits and limits</h2>
        <p>
          Scenario and data: Microsoft&apos;s Agentic Inventory Planning MicroHack (MIT licence).{" "}
          <a href="https://github.com/microsoft/MicroHack/tree/main/03-Azure/01-04-AI/02_Inventory_Planning_Fabric" target="_blank" rel="noreferrer">See the source lab</a>.
          Zava is fictional, there are only six weeks of sales, and nothing here is a real order. Built with AI assistance; the design
          decisions and rules are mine.
        </p>
      </section>
    </article>
  );
}
