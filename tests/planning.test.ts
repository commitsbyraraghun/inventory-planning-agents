import { describe, expect, it } from "vitest";
import { SEED } from "@/lib/data";
import { buildPlan, isSupplierDelayed, openOrders, stockStatus, type Plan } from "@/lib/planning";

const TOOLS = ["P004", "P005", "P006"];
const HEATWAVE = { productIds: TOOLS, locationIds: ["ST03", "ST04"] }; // Portland, Seattle
const EVERYWHERE = { productIds: TOOLS, locationIds: SEED.stores.map((s) => s.storeId) };

const units = (plan: Plan, kind: string, productId: string, toId: string) =>
  plan.lines.filter((l) => l.kind === kind && l.productId === productId && l.toId === toId)
    .reduce((total, l) => total + l.quantity, 0);

describe("stockStatus", () => {
  it.each([
    ["P004", "ST04", 6.0, "critical"],
    ["P004", "ST03", 8.0, "critical"],
    ["P005", "ST04", 12.25, "critical"],
    ["P005", "ST03", 8.75, "critical"],
    ["P006", "ST04", 32.67, "at_risk"],
    ["P006", "ST03", 14.0, "critical"],
    ["P007", "ST03", null, "adequate"],
  ])("%s at %s", (productId, locationId, cover, status) => {
    const result = stockStatus(SEED, productId, locationId);
    expect(result.status).toBe(status);
    if (cover !== null) expect(result.daysOfCover).toBeCloseTo(cover, 2);
  });

  it("does not invent demand for warehouses", () => {
    expect(stockStatus(SEED, "P004", "WH01")).toMatchObject({ dailyDemand: null, daysOfCover: null, status: "at_risk" });
  });
});

describe("open orders", () => {
  it("counts the leaf blower order and flags the overdue paint order", () => {
    expect(openOrders(SEED)).toEqual([
      expect.objectContaining({ orderId: "ORD-1001", overdue: true, expectedDate: "2026-06-22" }),
      expect.objectContaining({ orderId: "ORD-1004", overdue: false, expectedDate: "2026-07-23", daysAway: 10, supplierDelayed: true }),
    ]);
  });

  it("detects only the supplier named in a delay signal", () => {
    expect(SEED.suppliers.filter((s) => isSupplierDelayed(SEED, s.supplierId)).map((s) => s.name)).toEqual(["PowerTool Depot"]);
  });
});

describe("heatwave scenario", () => {
  const plan = buildPlan(SEED, HEATWAVE, "transfer_and_wait");

  it.each([
    ["P004", "ST04", 14], ["P004", "ST03", 11],
    ["P005", "ST04", 29], ["P005", "ST03", 31],
    ["P006", "ST04", 11], ["P006", "ST03", 27],
  ])("moves %s to %s now: %i", (productId, toId, quantity) => {
    expect(units(plan, "transfer_now", productId, toId)).toBe(quantity);
  });

  it("uses Chicago alone when it can cover everything", () => {
    const donors = plan.lines.filter((l) => l.productId !== "P004").map((l) => l.fromId);
    expect(new Set(donors)).toEqual(new Set(["WH01"]));
  });

  it("covers the rest of the leaf blowers from the open order and buys nothing", () => {
    expect(units(plan, "transfer_later", "P004", "ST04")).toBe(40);
    expect(units(plan, "transfer_later", "P004", "ST03")).toBe(41);
    expect(plan.totals).toEqual({ unitsNow: 123, unitsLater: 81, unitsBought: 0, purchaseValue: 0, unitsShort: 1 });
  });

  it("reports Portland one leaf blower short over the 20-day bridge", () => {
    expect(plan.gaps).toEqual([{ productId: "P004", locationId: "ST03", shortUnits: 1, coverNeededDays: 20 }]);
  });

  it("takes both warehouses down to safety stock for leaf blowers, never below", () => {
    expect(plan.donorImpact.filter((d) => d.productId === "P004").map((d) => [d.locationId, d.after])).toEqual([["WH01", 30], ["WH02", 30]]);
    for (const donor of plan.donorImpact) expect(donor.after).toBeGreaterThanOrEqual(donor.safetyStock);
  });

  it("buys the remainder when the open order is not relied on", () => {
    const buy = buildPlan(SEED, HEATWAVE, "transfer_and_buy");
    expect(buy.totals).toMatchObject({ unitsNow: 123, unitsLater: 0, unitsBought: 81, purchaseValue: 7695, unitsShort: 3 });
  });

  it("reproduces the lab's rule", () => {
    const lab = buildPlan(SEED, HEATWAVE, "buy_only");
    expect(units(lab, "purchase", "P004", "ST04")).toBe(18);
    expect(units(lab, "purchase", "P004", "ST03")).toBe(16);
    expect(units(lab, "purchase", "P006", "ST03")).toBe(8);
    expect(lab.totals).toMatchObject({ unitsBought: 58, purchaseValue: 6150, unitsShort: 44 });
  });
});

describe("all locations scenario", () => {
  it("needs a purchase of 51 leaf blowers and nothing else", () => {
    const plan = buildPlan(SEED, EVERYWHERE, "transfer_and_wait");
    expect(plan.lines.filter((l) => l.kind === "purchase")).toEqual([
      expect.objectContaining({ productId: "P004", toId: "WH02", quantity: 51, purchaseValue: 4845 }),
    ]);
  });
});

describe("healthy scope", () => {
  it("produces no lines", () => {
    const paint = buildPlan(SEED, { productIds: ["P007"], locationIds: ["ST01", "ST02", "ST03", "ST04"] }, "transfer_and_wait");
    expect(paint.lines).toEqual([]);
  });
});
