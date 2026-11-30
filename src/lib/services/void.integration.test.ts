import { describe, it, expect, vi, beforeEach } from 'vitest';

// Global mutable holder populated after hoisting
function store() { return (globalThis as any).__voidStore; }

function matchesWhere(row: any, where: any): boolean {
  if (!where) return true;
  for (const [k, v] of Object.entries(where)) {
    if (k === 'NOT') {
      const notObj = v as any;
      if (notObj && typeof notObj === 'object' && 'id' in notObj) {
        if (row.id === notObj.id) return false;
      }
      continue;
    }
    if (k === 'voidedAt') {
      if (v === null) { if (row.voidedAt !== null && row.voidedAt !== undefined) return false; }
      else { if (row.voidedAt !== v) return false; }
      continue;
    }
    if (row[k] !== v) return false;
  }
  return true;
}

function makeModel(arr: any[]) {
  return {
    findUnique: vi.fn(async ({ where }: any) => arr.find((r) => r.id === where.id) ?? null),
    findMany: vi.fn(async ({ where }: any = {}) => arr.filter((r) => matchesWhere(r, where))),
    update: vi.fn(async ({ where, data }: any) => {
      const r = arr.find((x) => x.id === where.id);
      if (!r) throw new Error('not found');
      for (const [k, v] of Object.entries(data)) {
        if (v && typeof v === 'object' && 'increment' in (v as any)) r[k] = (r[k] ?? 0) + (v as any).increment;
        else if (v && typeof v === 'object' && 'decrement' in (v as any)) r[k] = (r[k] ?? 0) - (v as any).decrement;
        else r[k] = v;
      }
      return r;
    })
  };
}

vi.mock('@/lib/prisma', () => {
  const g: any = globalThis as any;
  if (!g.__voidStore) g.__voidStore = { purchases: [], processes: [], salesGb: [], productions: [], powderSales: [], packaging: [] };
  function store() { return (globalThis as any).__voidStore; }
  function matchesWhere(row: any, where: any): boolean {
    if (!where) return true;
    for (const [k, v] of Object.entries(where)) {
      if (k === 'NOT') {
        const notObj = v as any;
        if (notObj && typeof notObj === 'object' && 'id' in notObj) {
          if (row.id === notObj.id) return false;
        }
        continue;
      }
      if (k === 'voidedAt') {
        if (v === null) { if (row.voidedAt !== null && row.voidedAt !== undefined) return false; }
        else { if (row.voidedAt !== v) return false; }
        continue;
      }
      if (row[k] !== v) return false;
    }
    return true;
  }
  function makeModel(arr: any[]) {
    return {
      findUnique: async ({ where }: any) => arr.find((r) => r.id === where.id) ?? null,
      findMany: async ({ where }: any = {}) => arr.filter((r) => matchesWhere(r, where)),
      update: async ({ where, data }: any) => {
        const r = arr.find((x) => x.id === where.id);
        if (!r) throw new Error('not found');
        for (const [k, v] of Object.entries(data)) {
          if (v && typeof v === 'object' && 'increment' in (v as any)) r[k] = (r[k] ?? 0) + (v as any).increment;
          else if (v && typeof v === 'object' && 'decrement' in (v as any)) r[k] = (r[k] ?? 0) - (v as any).decrement;
          else r[k] = v;
        }
        return r;
      }
    };
  }
  const proxy: any = new Proxy({}, {
    get(_t, prop) {
      if (prop === '$transaction') return async (fn: any) => fn(proxy);
      const s = store();
      if (prop === 'purchaseTransaction') return makeModel(s.purchases);
      if (prop === 'processTransaction') return makeModel(s.processes);
      if (prop === 'salesTransaction') return makeModel(s.salesGb);
      if (prop === 'powderProduction') return makeModel(s.productions);
      if (prop === 'powderSales') return makeModel(s.powderSales);
      if (prop === 'packagingStock') return makeModel(s.packaging);
      return undefined;
    }
  });
  (globalThis as any).__voidProxy = proxy;
  return { prisma: proxy };
});

// Use the proxy from global
const prismaProxy: any = (globalThis as any).__voidProxy;

import { voidPurchase } from './purchases';
import { voidProcess } from './processes';
import { voidSaleGb, voidPowderSale } from './sales';
import { voidProduction } from './powder';
import { getMovementSource } from './movements';

function resetStore() {
  const s = store();
  s.purchases = []; s.processes = []; s.salesGb = []; s.productions = []; s.powderSales = []; s.packaging = [];
}

function mkPurchase(id: string, qty: number, price: number, stage = 'WET') {
  return { id, date: new Date('2026-05-01T12:00:00.000Z'), supplierId: 's1', stage, quantityKg: qty, purchasePricePerKg: price, paymentMethod: 'TUNAI', createdAt: new Date(), voidedAt: null, voidedBy: null, voidReason: null };
}

describe('TAMBAHAN-2: void service (in-memory prisma)', () => {
  beforeEach(() => resetStore());

  describe('voidPurchase', () => {
    it('void berhasil: saldo dan rata-rata kembali benar (manual: 100@40000 + 50@46000 -> void 2nd -> 100@40000)', async () => {
      store().purchases.push(mkPurchase('p1', 100, 40000));
      store().purchases.push(mkPurchase('p2', 50, 46000));
      await voidPurchase('p2', 'u1', 'salah input');
      const src = await getMovementSource();
      expect(src.purchases).toHaveLength(1);
      expect(src.purchases[0].quantityKg).toBe(100);
    });

    it('void ganda ditolak', async () => {
      store().purchases.push(mkPurchase('p1', 100, 40000));
      await voidPurchase('p1', 'u1', 'alasan');
      await expect(voidPurchase('p1', 'u1', 'alasan')).rejects.toThrow('sudah dibatalkan');
    });

    it('alasan kosong ditolak', async () => {
      store().purchases.push(mkPurchase('p1', 100, 40000));
      await expect(voidPurchase('p1', 'u1', '   ')).rejects.toThrow('wajib diisi');
    });

    it('void yang membuat stok minus ditolak dan tidak menyimpan', async () => {
      store().purchases.push(mkPurchase('p1', 100, 40000));
      store().processes.push({ id: 'pr1', date: new Date('2026-05-02T12:00:00.000Z'), fromStage: 'WET', toStage: 'DRYING', inputKg: 80, outputKg: 40, shrinkageKg: 40, shrinkagePct: 50, costPerKg: 30000, createdAt: new Date(), voidedAt: null, voidedBy: null, voidReason: null });
      const before = store().purchases.find((p: any) => p.id === 'p1')!.voidedAt;
      await expect(voidPurchase('p1', 'u1', 'alasan')).rejects.toThrow(/minus/);
      expect(store().purchases.find((p: any) => p.id === 'p1')!.voidedAt).toBe(before);
    });
  });

  describe('voidProcess', () => {
    it('void berhasil', async () => {
      store().processes.push({ id: 'pr1', date: new Date('2026-05-02T12:00:00.000Z'), fromStage: 'WET', toStage: 'DRYING', inputKg: 10, outputKg: 8, shrinkageKg: 2, shrinkagePct: 20, costPerKg: 1000, createdAt: new Date(), voidedAt: null, voidedBy: null, voidReason: null });
      await voidProcess('pr1', 'u1', 'salah');
      expect(store().processes[0].voidedAt).not.toBeNull();
    });
    it('void ganda ditolak', async () => {
      store().processes.push({ id: 'pr1', date: new Date('2026-05-02T12:00:00.000Z'), fromStage: 'WET', toStage: 'DRYING', inputKg: 10, outputKg: 8, shrinkageKg: 2, shrinkagePct: 20, costPerKg: 1000, createdAt: new Date(), voidedAt: null, voidedBy: null, voidReason: null });
      await voidProcess('pr1', 'u1', 'alasan');
      await expect(voidProcess('pr1', 'u1', 'alasan')).rejects.toThrow('sudah dibatalkan');
    });
    it('alasan kosong ditolak', async () => {
      store().processes.push({ id: 'pr1', date: new Date('2026-05-02T12:00:00.000Z'), fromStage: 'WET', toStage: 'DRYING', inputKg: 10, outputKg: 8, shrinkageKg: 2, shrinkagePct: 20, costPerKg: 1000, createdAt: new Date(), voidedAt: null, voidedBy: null, voidReason: null });
      await expect(voidProcess('pr1', 'u1', '')).rejects.toThrow('wajib diisi');
    });
  });

  describe('voidSaleGb', () => {
    it('void berhasil', async () => {
      store().salesGb.push({ id: 's1', date: new Date('2026-05-02T12:00:00.000Z'), customerId: 'c1', quantityKg: 5, sellingPricePerKg: 50000, scaleShrinkageKg: 0, notes: null, createdAt: new Date(), voidedAt: null, voidedBy: null, voidReason: null });
      await voidSaleGb('s1', 'u1', 'alasan');
      expect(store().salesGb[0].voidedAt).not.toBeNull();
    });
    it('void ganda ditolak', async () => {
      store().salesGb.push({ id: 's1', date: new Date('2026-05-02T12:00:00.000Z'), customerId: 'c1', quantityKg: 5, sellingPricePerKg: 50000, scaleShrinkageKg: 0, notes: null, createdAt: new Date(), voidedAt: null, voidedBy: null, voidReason: null });
      await voidSaleGb('s1', 'u1', 'alasan');
      await expect(voidSaleGb('s1', 'u1', 'alasan')).rejects.toThrow('sudah dibatalkan');
    });
  });

  describe('voidPowderSale', () => {
    it('void berhasil', async () => {
      store().powderSales.push({ id: 'ps1', date: new Date('2026-05-02T12:00:00.000Z'), grade: 'GRADE_A', quantityKg: 2, channel: 'TOKO', customerName: null, sellingPrice: 60000, createdAt: new Date(), voidedAt: null, voidedBy: null, voidReason: null });
      await voidPowderSale('ps1', 'u1', 'alasan');
      expect(store().powderSales[0].voidedAt).not.toBeNull();
    });
    it('alasan kosong ditolak', async () => {
      store().powderSales.push({ id: 'ps1', date: new Date('2026-05-02T12:00:00.000Z'), grade: 'GRADE_A', quantityKg: 2, channel: 'TOKO', customerName: null, sellingPrice: 60000, createdAt: new Date(), voidedAt: null, voidedBy: null, voidReason: null });
      await expect(voidPowderSale('ps1', 'u1', ' ')).rejects.toThrow('wajib diisi');
    });
  });

  describe('voidProduction', () => {
    it('void berhasil dan kemasan kembali', async () => {
      store().packaging.push({ id: 'pkg1', name: 'Pouch', quantity: 10, minLimit: 0 });
      store().productions.push({ id: 'prod1', date: new Date('2026-05-02T12:00:00.000Z'), grade: 'GRADE_A', outputKg: 4, greenBeanUsedKg: 4.7, packagingUsedPcs: 3, packagingId: 'pkg1', createdAt: new Date(), voidedAt: null, voidedBy: null, voidReason: null, packaging: { name: 'Pouch' } });
      const before = store().packaging[0].quantity;
      await voidProduction('prod1', 'u1', 'alasan');
      expect(store().productions[0].voidedAt).not.toBeNull();
      expect(store().packaging[0].quantity).toBe(before + 3);
    });
    it('void ganda ditolak', async () => {
      store().packaging.push({ id: 'pkg1', name: 'Pouch', quantity: 10, minLimit: 0 });
      store().productions.push({ id: 'prod1', date: new Date('2026-05-02T12:00:00.000Z'), grade: 'GRADE_A', outputKg: 4, greenBeanUsedKg: 4.7, packagingUsedPcs: 3, packagingId: 'pkg1', createdAt: new Date(), voidedAt: null, voidedBy: null, voidReason: null, packaging: { name: 'Pouch' } });
      await voidProduction('prod1', 'u1', 'alasan');
      await expect(voidProduction('prod1', 'u1', 'alasan')).rejects.toThrow('sudah dibatalkan');
    });
  });

  describe('void tidak masuk agregasi', () => {
    it('getMovementSource mengecualikan voided', async () => {
      store().productions.push({ id: 'prod1', date: new Date('2026-05-02T12:00:00.000Z'), grade: 'GRADE_A', outputKg: 4, greenBeanUsedKg: 4.7, packagingUsedPcs: 0, packagingId: null, createdAt: new Date(), voidedAt: new Date(), voidedBy: 'u1', voidReason: 'x', packaging: null });
      const src = await getMovementSource();
      expect(src.productions).toHaveLength(0);
    });
  });
});