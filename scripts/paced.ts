import type { Model } from "../lib/llm";

/** Spaces out calls to stay under the provider's per-minute limit (LLM_MIN_GAP_MS). Counts calls. */
export function paced(model: Model, gapMs = Number(process.env.LLM_MIN_GAP_MS ?? 3500)): Model & { calls: number } {
  let last = 0;
  const wrapper = {
    calls: 0,
    async complete(...args: Parameters<Model["complete"]>) {
      const wait = last + gapMs - Date.now();
      if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
      last = Date.now();
      wrapper.calls++;
      return model.complete(...args);
    },
  };
  return wrapper;
}
