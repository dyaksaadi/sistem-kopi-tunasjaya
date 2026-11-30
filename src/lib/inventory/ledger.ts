// FR-1.3: Stock ledger (riwayat masuk/keluar per tanggal), saldo per item,
// dan peringatan batas minimum — logika murni, tanpa koneksi database.
import { replayStock, type StockEvent, type StockStage } from './weightedAverage';
import { stockAlertLevel, type StockAlertLevel } from './alerts';
import { powderBalance, type PowderGrade } from './powder';
import { wibDateKey } from '../format';

export type { StockEvent, StockStage } from './weightedAverage';

// ---- Sumber mutasi (diisi service layer dari database) ----
export interface PurchaseRow {
  date: Date | string;
  stage: string;
  quantityKg: number;
  purchasePricePerKg: number;
}
export interface ProcessRow {
  date: Date | string;
  fromStage: string;
  toStage: string;
  inputKg: number;
  outputKg: number;
  costPerKg: number;
}
export interface SalesGbRow {
  date: Date | string;
  quantityKg: number;
}
export interface ProductionRow {
  date: Date | string;
  grade: string;
  outputKg: number;
  greenBeanUsedKg: number;
  packagingUsedPcs: number;
  packagingName?: string | null;
}
export interface PowderSaleRow {
  date: Date | string;
  grade: string;
  quantityKg: number;
}

export interface MovementSource {
  purchases: PurchaseRow[];
  processes: ProcessRow[];
  salesGb: SalesGbRow[];
  productions: ProductionRow[];
  powderSales: PowderSaleRow[];
}

export const EMPTY_MOVEMENTS: MovementSource = {
  purchases: [],
  processes: [],
  salesGb: [],
  productions: [],
  powderSales: []
};

export const STAGES: StockStage[] = ['WET', 'DRYING', 'GREEN_BEAN'];

export const STAGE_LABEL: Record<StockStage, string> = {
  WET: 'Kopi Basah',
  DRYING: 'Kopi Jemur',
  GREEN_BEAN: 'Green Bean'
};

export const POWDER_LABEL: Record<PowderGrade, string> = {
  GRADE_A: 'Kopi Ndeso Grade A',
  GRADE_B: 'Kopi Ndeso Grade B'
};

export const POWDER_ITEM_KEY: Record<PowderGrade, string> = {
  GRADE_A: 'POWDER_A',
  GRADE_B: 'POWDER_B'
};

export function packagingItemKey(name: string): string {
  return `KEMASAN:${name}`;
}

// ---- FR-1.1: mutasi per tahap -> saldo & harga beli rata-rata tertimbang ----

export function buildStockEvents(src: MovementSource): StockEvent[] {
  const events: StockEvent[] = [];
  for (const p of src.purchases) {
    events.push({
      date: p.date,
      kind: 'purchase',
      stage: p.stage as StockStage,
      qtyKg: p.quantityKg,
      costPerKg: p.purchasePricePerKg
    });
  }
  for (const pr of src.processes) {
    events.push({ date: pr.date, kind: 'process_out', stage: pr.fromStage as StockStage, qtyKg: pr.inputKg });
    events.push({
      date: pr.date,
      kind: 'process_in',
      stage: pr.toStage as StockStage,
      qtyKg: pr.outputKg,
      costPerKg: pr.costPerKg
    });
  }
  for (const s of src.salesGb) {
    events.push({ date: s.date, kind: 'sale', stage: 'GREEN_BEAN', qtyKg: s.quantityKg });
  }
  for (const prod of src.productions) {
    events.push({ date: prod.date, kind: 'production', stage: 'GREEN_BEAN', qtyKg: prod.greenBeanUsedKg });
  }
  return events;
}

export interface StageBalance {
  stage: StockStage;
  label: string;
  qtyKg: number;
  avgCostPerKg: number;
  totalValue: number;
}

/** Saldo real-time per tahap + harga beli rata-rata tertimbang (FR-1.1). */
export function stageBalances(src: MovementSource): StageBalance[] {
  const events = buildStockEvents(src);
  return STAGES.map((stage) => {
    const state = replayStock(events.filter((e) => e.stage === stage));
    return {
      stage,
      label: STAGE_LABEL[stage],
      qtyKg: state.qtyKg,
      avgCostPerKg: state.avgCostPerKg,
      totalValue: state.totalValue
    };
  });
}

/** Saldo Kopi Ndeso per grade = Σ produksi − Σ penjualan (FR-1.2). */
export function powderBalances(src: MovementSource): Record<PowderGrade, number> {
  return powderBalance(
    src.productions.map((p) => ({ grade: p.grade as PowderGrade, quantityKg: p.outputKg })),
    src.powderSales.map((s) => ({ grade: s.grade as PowderGrade, quantityKg: s.quantityKg }))
  );
}

// ---- FR-1.3: stock ledger masuk/keluar per tanggal ----

export type ItemUnit = 'KG' | 'PCS';

export interface LedgerEntry {
  dateKey: string; // YYYY-MM-DD menurut WIB
  itemKey: string;
  unit: ItemUnit;
  inQty: number;
  outQty: number;
}

export interface LedgerFilter {
  itemKey?: string;
  from?: string; // YYYY-MM-DD
  to?: string; // YYYY-MM-DD
}

/**
 * Agregasi semua mutasi menjadi baris ledger per (tanggal, item).
 * Masuk: pembelian, proses masuk, produksi bubuk, kemasan terpakai (keluar).
 * Keluar: proses keluar, penjualan green bean, produksi (green bean), penjualan bubuk.
 */
export function buildLedger(src: MovementSource, filter: LedgerFilter = {}): LedgerEntry[] {
  const bucket = new Map<string, LedgerEntry>();

  const add = (date: Date | string, itemKey: string, unit: ItemUnit, inQty: number, outQty: number) => {
    const dateKey = wibDateKey(date);
    const key = `${dateKey}|${itemKey}`;
    let entry = bucket.get(key);
    if (!entry) {
      entry = { dateKey, itemKey, unit, inQty: 0, outQty: 0 };
      bucket.set(key, entry);
    }
    entry.inQty += inQty;
    entry.outQty += outQty;
  };

  for (const p of src.purchases) add(p.date, p.stage, 'KG', p.quantityKg, 0);
  for (const pr of src.processes) {
    add(pr.date, pr.fromStage, 'KG', 0, pr.inputKg);
    add(pr.date, pr.toStage, 'KG', pr.outputKg, 0);
  }
  for (const s of src.salesGb) add(s.date, 'GREEN_BEAN', 'KG', 0, s.quantityKg);
  for (const prod of src.productions) {
    add(prod.date, 'GREEN_BEAN', 'KG', 0, prod.greenBeanUsedKg);
    add(prod.date, POWDER_ITEM_KEY[prod.grade as PowderGrade] ?? prod.grade, 'KG', prod.outputKg, 0);
    if (prod.packagingName) {
      add(prod.date, packagingItemKey(prod.packagingName), 'PCS', 0, prod.packagingUsedPcs);
    }
  }
  for (const s of src.powderSales) {
    add(s.date, POWDER_ITEM_KEY[s.grade as PowderGrade] ?? s.grade, 'KG', 0, s.quantityKg);
  }

  const rows = [...bucket.values()].filter((e) => {
    if (filter.itemKey && e.itemKey !== filter.itemKey) return false;
    if (filter.from && e.dateKey < filter.from) return false;
    if (filter.to && e.dateKey > filter.to) return false;
    return true;
  });

  rows.sort((a, b) => b.dateKey.localeCompare(a.dateKey) || a.itemKey.localeCompare(b.itemKey));
  return rows;
}

// ---- FR-1.3: peringatan batas minimum per item ----

export interface LimitRow {
  itemKey: string;
  minLimit: number;
}

export interface PackagingRow {
  id: string;
  name: string;
  quantity: number;
}

export interface ItemStatus {
  itemKey: string;
  label: string;
  qty: number;
  unit: ItemUnit;
  minLimit: number | null;
  alert: StockAlertLevel | null;
}

/** Gabungan saldo + batas minimum -> status per item (OK / AMBER / RED). */
export function itemStatuses(
  src: MovementSource,
  limits: LimitRow[],
  packaging: PackagingRow[]
): ItemStatus[] {
  const limitMap = new Map(limits.map((l) => [l.itemKey, l.minLimit]));
  const statuses: ItemStatus[] = [];

  for (const balance of stageBalances(src)) {
    const minLimit = limitMap.get(balance.stage) ?? null;
    statuses.push({
      itemKey: balance.stage,
      label: balance.label,
      qty: balance.qtyKg,
      unit: 'KG',
      minLimit,
      alert: stockAlertLevel(balance.qtyKg, minLimit)
    });
  }

  const powder = powderBalances(src);
  for (const grade of ['GRADE_A', 'GRADE_B'] as PowderGrade[]) {
    const itemKey = POWDER_ITEM_KEY[grade];
    const minLimit = limitMap.get(itemKey) ?? null;
    statuses.push({
      itemKey,
      label: POWDER_LABEL[grade],
      qty: powder[grade],
      unit: 'KG',
      minLimit,
      alert: stockAlertLevel(powder[grade], minLimit)
    });
  }

  for (const pack of packaging) {
    const itemKey = packagingItemKey(pack.name);
    const minLimit = limitMap.get(itemKey) ?? null;
    statuses.push({
      itemKey,
      label: pack.name,
      qty: pack.quantity,
      unit: 'PCS',
      minLimit,
      alert: stockAlertLevel(pack.quantity, minLimit)
    });
  }

  return statuses;
}
