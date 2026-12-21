# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Primary: recruiters and hiring managers who reach the site from Rahul Raghunathan's CV, usually skimming for one to two minutes. They need to grasp within seconds what the app does and why it shows good judgement about AI agents, then watch a recorded run. Secondary: interviewers in a live interview, where Rahul shares an access code so they can ask their own question with the live agents.

## Product Purpose
A working demo of an AI-agent workflow for retail inventory planning. A planner asks one question in plain words; four AI agents and a coordinator written in code turn it into a stock-transfer and purchase proposal; a person approves an exact version before anything happens. Success for the public site: a visitor understands the workflow and the design thinking behind it, and can reach Rahul.

## Positioning
Agents only interpret, choose, challenge and write. Plain code does every calculation and decides the order of steps, checks reject invented numbers, a failed step stops the run instead of guessing, and approval is tied to a version. It is a redesign of Microsoft's Agentic Inventory Planning MicroHack lab, not a copy: the lab only buys from the supplier and lets the AI do arithmetic.

## Operating Context
- Public site on Vercel, linked from a CV. Most visitors watch a recorded run (free, no setup).
- Live runs need an access code that Rahul gives out in interviews; limited to 20 runs a day; about 30 to 60 seconds per run.
- Two recorded scenarios: "Heatwave, Pacific Northwest" and "Leaf blowers, all locations".
- A "How it works" page explains the redesign, the agents, failure handling, measured results and the path to production.

## Capabilities and Constraints
- Next.js app; pages in `app/`, UI in `components/`, all planning maths in `lib/planning.ts`.
- Recorded runs must not start on page load: the visitor chooses between watching a recorded run and running it live.
- Decision step: approve, change quantities (creates a new version) or reject with a reason; live runs also accept plain-English changes.
- Everything is simulated; nothing is really ordered, and the data has no transfer costs, so no savings are claimed.
- The GitHub repo is private: do not link to files in it.

## Brand Commitments
- Built by Rahul Raghunathan; show his name with a LinkedIn link (www.linkedin.com/in/raghunathanrahul117). Do not show his email.
- Credit Microsoft's MicroHack data (MIT licence) and state that Zava is fictional.
- Plain, direct English. Do not use em dashes.

## Evidence on Hand
- Measured on GPT-6 Luna, 20 runs (`evals/summary.md`): 20 of 20 reached the decision with the right products and places; 1 of 20 chose an option another option beats on both shortage and spend; the reviewer caught a deliberately bad plan 10 of 10 times; 2 answers rejected by the checks, both corrected on retry.
- Heatwave run: options $0 / 1 unit short (transfer and wait), $7,695 / 3 short (transfer and buy), $6,150 / 44 short (buy only, the lab's rule).
- Agent roles: Demand Sensing "the listener", Inventory Optimisation "the decision maker", Plan Reviewer "the critic", Replenishment Action "the writer"; each with what it gets, gives back, and cannot do.
- No testimonials, users or business results exist; do not invent any.

## Product Principles
1. Show, then explain: the run itself is the proof; explanations support it.
2. Honest about limits: simulated data, no claimed savings, measured results only.
3. People decide: every screen makes clear that nothing happens without approval.
4. Respect a skimmer's time: the point must land in the first screen.

## Accessibility & Inclusion
Keep keyboard access, visible focus, live-region updates for run steps, and reduced-motion support that the current app already has.
