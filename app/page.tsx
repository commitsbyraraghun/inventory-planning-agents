import { PlannerApp } from "@/components/PlannerApp";
import heatwave from "@/data/recorded/heatwave.json";
import network from "@/data/recorded/all-locations.json";
import type { RecordedRun } from "@/lib/recorded";

export default function Home() {
  const recorded = [heatwave, network] as unknown as RecordedRun[];
  return (
    <>
      <section className="intro">
        <h1>A planner asks one question. Four agents work it out. A person decides.</h1>
        <p>
          A heatwave hits the Pacific Northwest. Watch the agents check demand, weigh the options, challenge each other and
          draft a proposal. Nothing happens until you approve it.
        </p>
      </section>
      <PlannerApp recorded={recorded} liveEnabled={Boolean(process.env.LIVE_ACCESS_CODE)} />
    </>
  );
}
