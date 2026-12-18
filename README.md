# Agentic Inventory Planning

A planner asks one question. Four AI agents and a coordinator written in plain code work it out. A person approves an exact version before anything happens.

Built on Microsoft's Agentic Inventory Planning MicroHack data (MIT licence, see `data/README.md`). Zava is fictional and nothing is ordered for real: every result is labelled "simulated".

## How it works

![The workflow: the planner's question goes to the Demand Sensing agent, then the calculator (code) builds three options, the Inventory Optimisation agent chooses one, the Plan Reviewer challenges it and can send it back once, the Replenishment Action agent writes the proposal, the planner approves, changes or rejects an exact version, and approved actions are recorded as simulated, never sent.](docs/workflow.svg)

- **The coordinator is code, not an agent.** It decides the route, so every run follows the same rules.
- **Agents never do arithmetic.** All quantities come from `lib/planning.ts`, which is tested against an answer key.
- **Agents hand over answers through a checked tool.** Code rejects a malformed answer, an unknown id, a number that is not in the agent's data, or a move between two cities that no plan line has. One retry, then the run stops and says so.
- **Approval is tied to a version.** Changing a quantity makes a new version; approving an old one does nothing.

## Run it on your machine

You need Node.js 22 or later.

```bash
npm install
cp .env.example .env.local      # then fill it in: see below
npm run db:setup                # creates the tables and loads Microsoft's data; safe to run again
npm run dev                     # open http://localhost:3000
```

`.env.local` needs:

| Setting | What it is |
| --- | --- |
| `DATABASE_URL` | A Postgres connection string. Built and tested on Neon's free plan |
| `LLM_API_KEY` | An OpenRouter key. Default model `openai/gpt-6-luna`; any OpenAI-compatible provider works via `LLM_BASE_URL` and `LLM_MODEL` |
| `LIVE_ACCESS_CODE` | The code a visitor types to start a live run. Leave it empty to switch live runs off |

Without any settings the page still works: it replays the recorded runs in `data/recorded/`.

## Ways to run the workflow

| What you want | How | Cost |
| --- | --- | --- |
| Watch a real run without any setup | Open the page: a recorded scenario replays step by step (or skip to the decision), then approve, change or reject it | Free |
| Ask your own question in the browser | With all three settings and `npm run db:setup` done, run `npm run dev`, type a question and the access code | About a fifth of a cent per run |
| Run a scenario from the terminal and save it | `npm run record -- heatwave` or `npm run record -- all-locations` | Same |
| Measure the agents | `npm run evaluate -- 10`: ten runs per scenario plus a reviewer test; results in `evals/summary.md` | About 5 cents |
| Check the rules and code, no AI | `npm test` | Free |

## Measured results

On GPT-6 Luna, ten runs of each scenario plus ten runs of a reviewer test (`evals/summary.md`):

- Reached the decision with the right products and places: 20 of 20
- Chose an option that another option beats on both shortage and spend: 1 of 20. In that heatwave run the optimiser distrusted the delayed open order and bought from the same delayed supplier instead, and the reviewer let it through because the risk was disclosed
- Reviewer caught a deliberately bad plan: 10 of 10
- Answers the checks sent back: 2, both invented numbers, both corrected on the retry

Every change to the agents was measured before and after, and each set of results is kept in `evals/`. Three fixes to what the agents are shown took the dominated choices from 3 of 4 runs to 0 of 4 in a two-run check. A fix to the drafting check then removed the false rejections that had stopped 1 of 10 all-locations runs (`evals/before-city-lists.md`).

## Code map

| Path | What it does |
| --- | --- |
| `lib/planning.ts` | Every planning rule and calculation. No AI |
| `lib/agents.ts` | The four agents: instructions, tools, checks |
| `lib/agent.ts` | The shared agent loop: tools, then a checked answer, one retry |
| `lib/coordinator.ts` | Decides the next step in code; runs one step at a time |
| `lib/approval.ts` | The approval gate |
| `lib/store.ts`, `db/schema.sql` | Saving runs in Postgres; each step is saved atomically |
| `app/`, `components/` | The page and the "How it works" case study |
| `scripts/` | Database setup, recording runs, evaluation, release check |
| `tests/` | 67 tests; storage tests run the real schema on PGlite |

## Checks before release

- `npm test`
- `npm run check-release`: refuses to ship a recorded run made with fake agents
