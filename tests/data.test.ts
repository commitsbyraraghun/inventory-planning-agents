import { describe, expect, it } from "vitest";
import { getLocation, getStock, SEED } from "@/lib/data";

describe("source data", () => {
  it("has the row counts Microsoft published", () => {
    expect(Object.fromEntries(Object.entries(SEED).map(([name, rows]) => [name, rows.length]))).toEqual({
      demandhistory: 288, externalsignals: 8, inventory: 72, products: 12, replenishmentorders: 4, stores: 6, suppliers: 4,
    });
  });

  it("finds the Seattle leaf blowers from the case study", () => {
    expect(getLocation(SEED, "ST04").city).toBe("Seattle");
    expect(getStock(SEED, "P004", "ST04")).toMatchObject({ onHand: 6, reorderPoint: 60, safetyStock: 30 });
  });

  it("refuses an unknown id instead of guessing", () => {
    expect(() => getLocation(SEED, "ST99")).toThrow("Unknown location ST99");
  });
});
