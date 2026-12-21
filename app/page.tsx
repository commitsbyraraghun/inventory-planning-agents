import { PlannerApp } from "@/components/PlannerApp";
import heatwave from "@/data/recorded/heatwave.json";
import network from "@/data/recorded/all-locations.json";
import type { RecordedRun } from "@/lib/recorded";

export default function Home() {
  const recorded = [heatwave, network] as unknown as RecordedRun[];
  return <PlannerApp recorded={recorded} liveEnabled={Boolean(process.env.LIVE_ACCESS_CODE)} />;
}
