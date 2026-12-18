import type { RunState } from "./run";

export type RecordedRun = {
  key: string; title: string; request: string; model: string; recordedAt: string; state: RunState;
};
