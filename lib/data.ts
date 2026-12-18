import demandhistory from "@/data/seed/demandhistory.json";
import externalsignals from "@/data/seed/externalsignals.json";
import inventory from "@/data/seed/inventory.json";
import products from "@/data/seed/products.json";
import replenishmentorders from "@/data/seed/replenishmentorders.json";
import stores from "@/data/seed/stores.json";
import suppliers from "@/data/seed/suppliers.json";

// Field names match Microsoft's source tables exactly.
export type Product = {
  productId: string; name: string; category: string; unitCost: number; leadTimeDays: number;
  supplierId: string; baseOnHand: number; baseWeeklyUnits: number;
};
export type Location = {
  storeId: string; name: string; city: string; state: string; region: string; type: string;
};
export type InventoryRow = {
  productId: string; storeId: string; onHand: number; reorderPoint: number; safetyStock: number;
};
export type DemandRow = { productId: string; storeId: string; weekStart: string; units: number };
export type Signal = {
  signalId: string; signalType: string; headline: string; region: string;
  affectedCategories: string; score: number; source: string;
};
export type Supplier = { supplierId: string; name: string; region: string; reliabilityScore: number };
export type OrderRow = {
  orderId: string; type: string; status: string; createdDate: string;
  itemsJson: string; requestedBy: string; approvedBy: string;
};

export type Dataset = {
  demandhistory: DemandRow[];
  externalsignals: Signal[];
  inventory: InventoryRow[];
  products: Product[];
  replenishmentorders: OrderRow[];
  stores: Location[];
  suppliers: Supplier[];
};

export const SEED: Dataset = {
  demandhistory, externalsignals, inventory, products, replenishmentorders, stores, suppliers,
};

export const SOURCE_TABLES = [
  "products", "stores", "suppliers", "inventory", "demandhistory", "externalsignals", "replenishmentorders",
] as const satisfies readonly (keyof Dataset)[];

export function getProduct(data: Dataset, productId: string): Product {
  const product = data.products.find((p) => p.productId === productId);
  if (!product) throw new Error(`Unknown product ${productId}`);
  return product;
}

export function getLocation(data: Dataset, locationId: string): Location {
  const location = data.stores.find((s) => s.storeId === locationId);
  if (!location) throw new Error(`Unknown location ${locationId}`);
  return location;
}

export function getStock(data: Dataset, productId: string, locationId: string): InventoryRow {
  const row = data.inventory.find((i) => i.productId === productId && i.storeId === locationId);
  if (!row) throw new Error(`No stock record for ${productId} at ${locationId}`);
  return row;
}
