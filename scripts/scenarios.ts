export const SCENARIOS = {
  heatwave: {
    title: "Heatwave, Pacific Northwest",
    request: "A prolonged heatwave and early spring across the Pacific Northwest is driving a surge in demand for garden and outdoor power equipment. Are our stores there covered on outdoor power tools, or are we already exposed?",
    expected: { productIds: ["P004", "P005", "P006"], locationIds: ["ST03", "ST04"] },
  },
  "all-locations": {
    title: "Leaf blowers, all locations",
    request: "Storm season and the heatwave are both coming. Check leaf blowers (P004) at every store and warehouse in the network and prepare what we need.",
    expected: { productIds: ["P004"], locationIds: ["ST01", "ST02", "ST03", "ST04", "WH01", "WH02"] },
  },
} as const;
export type ScenarioKey = keyof typeof SCENARIOS;
