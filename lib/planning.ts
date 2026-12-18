// Every number in the app comes from this file. No AI is involved.
import { getLocation, getProduct, getStock, type Dataset } from "./data";

export const AS_OF = "2026-07-13"; // the Monday after the last week of sales
export const TRANSFER_DAYS = 3; // assumption
export const DELAY_BUFFER_DAYS = 7; // assumption

export const STRATEGIES = ["transfer_and_wait", "transfer_and_buy", "buy_only"] as const;
export type Strategy = (typeof STRATEGIES)[number];

export type Scope = { productIds: string[]; locationIds: string[] };

export type StockStatus = {
  productId: string; locationId: string;
  onHand: number; reorderPoint: number; safetyStock: number; leadTimeDays: number;
  dailyDemand: number | null; daysOfCover: number | null;
  status: "critical" | "at_risk" | "adequate";
};

export type OpenOrder = {
  orderId: string; productId: string; locationId: string; quantity: number;
  expectedDate: string; daysAway: number; overdue: boolean; supplierDelayed: boolean;
};

export type LineKind = "transfer_now" | "transfer_later" | "purchase";
export type PlanLine = {
  lineId: string; kind: LineKind; productId: string;
  fromId: string | null; // null when a supplier delivers
  toId: string; quantity: number; arrivesBy: string;
  unitCost: number; purchaseValue: number; // purchaseValue is 0 for transfers
};

/** Units a shop must receive now to last until more stock can arrive. */
export type CoverTarget = { productId: string; locationId: string; coverNeededDays: number; unitsNeeded: number };
export type Gap = { productId: string; locationId: string; shortUnits: number; coverNeededDays: number };
export type DonorImpact = {
  productId: string; locationId: string; before: number; after: number; safetyStock: number; reorderPoint: number;
};

export type Plan = {
  strategy: Strategy; asOf: string; lines: PlanLine[]; coverTargets: CoverTarget[];
  gaps: Gap[]; donorImpact: DonorImpact[];
  totals: { unitsNow: number; unitsLater: number; unitsBought: number; purchaseValue: number; unitsShort: number };
};

const DAY_MS = 86_400_000;
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);
const sum = (values: Iterable<number>) => [...values].reduce((total, value) => total + value, 0);
// Rounds away floating point noise before rounding up, so 21.000000001 stays 21.
const ceil = (value: number) => Math.ceil(Number(value.toFixed(6)));

/** Higher of the 6-week and last 2-week average. Null when the location has no sales, as at warehouses. */
export function dailyDemand(data: Dataset, productId: string, locationId: string): number | null {
  const weeks = data.demandhistory
    .filter((row) => row.productId === productId && row.storeId === locationId)
    .sort((a, b) => a.weekStart.localeCompare(b.weekStart))
    .map((row) => row.units);
  if (weeks.length === 0) return null;
  const recent = weeks.slice(-2);
  return Math.max(sum(weeks) / weeks.length, sum(recent) / recent.length) / 7;
}

export function stockStatus(data: Dataset, productId: string, locationId: string): StockStatus {
  const { onHand, reorderPoint, safetyStock } = getStock(data, productId, locationId);
  const { leadTimeDays } = getProduct(data, productId);
  const demand = dailyDemand(data, productId, locationId);
  const daysOfCover = demand ? onHand / demand : null;
  const status =
    daysOfCover !== null && daysOfCover < leadTimeDays ? "critical" : onHand < reorderPoint ? "at_risk" : "adequate";
  return { productId, locationId, onHand, reorderPoint, safetyStock, leadTimeDays, dailyDemand: demand, daysOfCover, status };
}

export function scopeStatuses(data: Dataset, scope: Scope): StockStatus[] {
  return scope.productIds.flatMap((p) => scope.locationIds.map((l) => stockStatus(data, p, l)));
}

/** True when a supply signal reports a delay and names this supplier. */
export function isSupplierDelayed(data: Dataset, supplierId: string): boolean {
  const supplier = data.suppliers.find((s) => s.supplierId === supplierId);
  return !!supplier && data.externalsignals.some(
    (s) => s.signalType === "supply" && /delay/i.test(s.headline) && s.headline.includes(supplier.name),
  );
}

export function openOrders(data: Dataset): OpenOrder[] {
  return data.replenishmentorders
    .filter((order) => order.status === "submitted" && order.type === "purchase")
    .flatMap((order) => {
      const items = JSON.parse(order.itemsJson) as { sku: string; location: string; quantity: number }[];
      return items.map((item) => {
        const product = getProduct(data, item.sku);
        const expectedDate = addDays(order.createdDate, product.leadTimeDays);
        const daysAway = daysBetween(AS_OF, expectedDate);
        return {
          orderId: order.orderId, productId: item.sku, locationId: item.location, quantity: item.quantity,
          expectedDate, daysAway, overdue: daysAway < 0,
          supplierDelayed: isSupplierDelayed(data, product.supplierId),
        };
      });
    });
}

type Recipient = { id: string; need: number; stock: number; demand: number };

/** Shares units one at a time to whoever would run out first. Ties go to the shop that started worse off. */
function shareByCover(recipients: Recipient[], available: number): Map<string, number> {
  const given = new Map(recipients.map((r) => [r.id, 0]));
  const cover = (r: Recipient) => (r.stock + given.get(r.id)!) / r.demand;
  const startCover = (r: Recipient) => r.stock / r.demand;
  for (let unit = 0; unit < available; unit++) {
    const next = recipients
      .filter((r) => r.need > given.get(r.id)!)
      .sort((a, b) => cover(a) - cover(b) || startCover(a) - startCover(b) || a.id.localeCompare(b.id))[0];
    if (!next) break;
    given.set(next.id, given.get(next.id)! + 1);
  }
  return given;
}

/** Uses one warehouse when it can cover everything, otherwise the one with most to spare first. */
function pickDonors(shares: Map<string, number>, spare: Map<string, number>) {
  const left = new Map(spare);
  const bySpare = () => [...left].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const [topId, topSpare] = bySpare()[0] ?? ["", 0];
  const single = topSpare >= sum(shares.values());
  const moves: { fromId: string; toId: string; quantity: number }[] = [];
  for (const [toId, share] of [...shares].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))) {
    let open = share;
    while (open > 0) {
      const fromId = single ? topId : bySpare()[0][0];
      const quantity = Math.min(open, left.get(fromId)!);
      left.set(fromId, left.get(fromId)! - quantity);
      moves.push({ fromId, toId, quantity });
      open -= quantity;
    }
  }
  return moves;
}

export function buildPlan(data: Dataset, scope: Scope, strategy: Strategy): Plan {
  const lines: PlanLine[] = [];
  const coverTargets: CoverTarget[] = [];
  const warehouses = data.stores.filter((s) => s.type === "warehouse").map((s) => s.storeId);
  const scopeShops = scope.locationIds.filter((id) => getLocation(data, id).type === "retail");
  const scopeWarehouses = scope.locationIds.filter((id) => getLocation(data, id).type === "warehouse");

  for (const productId of scope.productIds) {
    const { leadTimeDays, unitCost } = getProduct(data, productId);
    const add = (kind: LineKind, fromId: string | null, toId: string, quantity: number, arrivesBy: string) => {
      if (quantity <= 0) return;
      lines.push({
        lineId: `${productId}-${kind}-${fromId ?? "supplier"}-${toId}`,
        kind, productId, fromId, toId, quantity, arrivesBy, unitCost,
        purchaseValue: kind === "purchase" ? quantity * unitCost : 0,
      });
    };

    const shops: Recipient[] = scopeShops
      .map((id) => {
        const stock = getStock(data, productId, id);
        return {
          id, stock: stock.onHand, demand: dailyDemand(data, productId, id) ?? 0,
          need: Math.max(0, stock.reorderPoint - stock.onHand),
        };
      })
      .filter((shop) => shop.need > 0 && shop.demand > 0);
    const now = new Map(shops.map((shop) => [shop.id, 0]));

    const addCoverTargets = (coverNeededDays: number) => {
      for (const shop of shops) {
        const unitsNeeded = Math.max(0, ceil(shop.demand * coverNeededDays) - shop.stock);
        coverTargets.push({ productId, locationId: shop.id, coverNeededDays, unitsNeeded });
      }
    };

    if (strategy === "buy_only") {
      // The lab's rule: 30 days of average demand minus stock, bought from the supplier.
      for (const shop of shops) {
        const weeks = data.demandhistory.filter((r) => r.productId === productId && r.storeId === shop.id);
        const monthly = (sum(weeks.map((r) => r.units)) / weeks.length / 7) * 30;
        add("purchase", null, shop.id, Math.max(0, Math.round(monthly - shop.stock)), addDays(AS_OF, leadTimeDays));
      }
      addCoverTargets(leadTimeDays);
      continue;
    }

    const stockAt = new Map(warehouses.map((id) => [id, getStock(data, productId, id)]));
    const aboveReorder = new Map(
      warehouses.map((id) => [id, Math.max(0, stockAt.get(id)!.onHand - stockAt.get(id)!.reorderPoint)]),
    );
    const inbound = strategy === "transfer_and_wait"
      ? openOrders(data).filter((o) => o.productId === productId && !o.overdue && warehouses.includes(o.locationId))
      : [];

    // 1. Full refill now, if warehouses stay at or above their own reorder point.
    const fullRefill = sum(shops.map((s) => s.need)) <= sum(aboveReorder.values());
    let spare = aboveReorder;
    if (fullRefill) {
      for (const shop of shops) now.set(shop.id, shop.need);
      addCoverTargets(leadTimeDays);
    } else {
      // 2. Bridge: enough to last until more stock arrives, down to warehouse safety stock.
      const wait = Math.min(...inbound.map((o) => o.daysAway + (o.supplierDelayed ? DELAY_BUFFER_DAYS : 0) + TRANSFER_DAYS));
      const bridgeDays = Math.min(leadTimeDays, wait);
      spare = new Map(
        warehouses.map((id) => [id, Math.max(0, stockAt.get(id)!.onHand - stockAt.get(id)!.safetyStock)]),
      );
      const bridge = shops.map((shop) => ({
        ...shop, need: Math.min(shop.need, Math.max(0, ceil(shop.demand * bridgeDays) - shop.stock)),
      }));
      for (const [id, quantity] of shareByCover(bridge, sum(spare.values()))) now.set(id, quantity);
      addCoverTargets(bridgeDays);
    }
    const sent = new Map(warehouses.map((id) => [id, 0]));
    for (const move of pickDonors(now, spare)) {
      add("transfer_now", move.fromId, move.toId, move.quantity, addDays(AS_OF, TRANSFER_DAYS));
      sent.set(move.fromId, sent.get(move.fromId)! + move.quantity);
    }

    // 3. Cover the rest from open orders once they land, keeping that warehouse at its reorder point.
    const inboundAt = (id: string) => sum(inbound.filter((o) => o.locationId === id).map((o) => o.quantity));
    const balance = new Map(
      warehouses.map((id) => {
        const stock = stockAt.get(id)!;
        return [id, stock.onHand - sent.get(id)! + inboundAt(id) - stock.reorderPoint];
      }),
    );
    const laterSpare = new Map(
      [...balance].filter(([id, value]) => inboundAt(id) > 0 && value > 0),
    );
    const stillNeeded = shops.map((shop) => ({
      ...shop, stock: shop.stock + now.get(shop.id)!, need: shop.need - now.get(shop.id)!,
    }));
    const later = shareByCover(stillNeeded, sum(laterSpare.values()));
    for (const move of pickDonors(later, laterSpare)) {
      const landing = Math.max(...inbound.filter((o) => o.locationId === move.fromId)
        .map((o) => o.daysAway + (o.supplierDelayed ? DELAY_BUFFER_DAYS : 0)));
      add("transfer_later", move.fromId, move.toId, move.quantity, addDays(AS_OF, landing + TRANSFER_DAYS));
      balance.set(move.fromId, balance.get(move.fromId)! - move.quantity);
    }

    // 4. Buy only what is still missing. A run that includes warehouses buys for the whole network.
    const missing = stillNeeded.map((shop) => ({ id: shop.id, quantity: shop.need - later.get(shop.id)! }));
    const arrives = addDays(AS_OF, leadTimeDays);
    if (scopeWarehouses.length > 0) {
      const net = sum(missing.map((m) => m.quantity)) - sum(scopeWarehouses.map((id) => balance.get(id)!));
      const neediest = [...scopeWarehouses].sort((a, b) => balance.get(a)! - balance.get(b)! || a.localeCompare(b))[0];
      add("purchase", null, neediest, net, arrives);
    } else {
      for (const item of missing) add("purchase", null, item.id, item.quantity, arrives);
    }
  }

  return finishPlan(data, strategy, lines, coverTargets);
}

/** Works out gaps, warehouse impact and totals from the lines. Also used after a planner changes a line. */
export function finishPlan(data: Dataset, strategy: Strategy, lines: PlanLine[], coverTargets: CoverTarget[]): Plan {
  const gaps = coverTargets.flatMap(({ productId, locationId, coverNeededDays, unitsNeeded }) => {
    const arriving = sum(
      lines.filter((l) => l.kind === "transfer_now" && l.productId === productId && l.toId === locationId)
        .map((l) => l.quantity),
    );
    const shortUnits = Math.max(0, unitsNeeded - arriving);
    return shortUnits > 0 ? [{ productId, locationId, shortUnits, coverNeededDays }] : [];
  });

  const sent = new Map<string, DonorImpact>();
  for (const line of lines) {
    if (line.kind !== "transfer_now" || !line.fromId) continue;
    const key = `${line.productId}-${line.fromId}`;
    const stock = getStock(data, line.productId, line.fromId);
    const impact = sent.get(key) ?? {
      productId: line.productId, locationId: line.fromId, before: stock.onHand, after: stock.onHand,
      safetyStock: stock.safetyStock, reorderPoint: stock.reorderPoint,
    };
    sent.set(key, { ...impact, after: impact.after - line.quantity });
  }

  const units = (kind: LineKind) => sum(lines.filter((l) => l.kind === kind).map((l) => l.quantity));
  return {
    strategy, asOf: AS_OF, lines, coverTargets, gaps, donorImpact: [...sent.values()],
    totals: {
      unitsNow: units("transfer_now"), unitsLater: units("transfer_later"), unitsBought: units("purchase"),
      purchaseValue: sum(lines.map((l) => l.purchaseValue)), unitsShort: sum(gaps.map((g) => g.shortUnits)),
    },
  };
}
