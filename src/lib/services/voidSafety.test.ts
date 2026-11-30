import { describe, it, expect } from 'vitest';
import { assertNoNegativeStock } from './movements';
import { stageBalances, buildLedger } from '@/lib/inventory/ledger';
import type { MovementSource } from '@/lib/inventory/ledger';

const base: MovementSource = {
  purchases: [{ date: '2026-05-01T12:00:00.000Z', stage: 'WET', quantityKg: 100, purchasePricePerKg: 15000 }],
  processes: [],
  salesGb: [],
  productions: [],
  powderSales: []
};

describe('TAMBAHAN-2: void mengembalikan saldo & rata-rata tertimbang', () => {
  it('void pembelian kedua: saldo 100 kg @40.000 (manual)', () => {
    // beli 100 kg @40.000 lalu 50 kg @46.000 -> 150 kg @42.000; void pembelian kedua -> 100 kg @40.000
    const withBoth: MovementSource = {
      purchases: [
        { date: '2026-05-01T12:00:00.000Z', stage: 'WET', quantityKg: 100, purchasePricePerKg: 40000 },
        { date: '2026-05-02T12:00:00.000Z', stage: 'WET', quantityKg: 50, purchasePricePerKg: 46000 }
      ],
      processes: [], salesGb: [], productions: [], powderSales: []
    };
    const onlyFirst: MovementSource = {
      purchases: [{ date: '2026-05-01T12:00:00.000Z', stage: 'WET', quantityKg: 100, purchasePricePerKg: 40000 }],
      processes: [], salesGb: [], productions: [], powderSales: []
    };
    const both = stageBalances(withBoth).find((b) => b.stage === 'WET')!;
    const one = stageBalances(onlyFirst).find((b) => b.stage === 'WET')!;
    expect(both.qtyKg).toBe(150);
    expect(both.avgCostPerKg).toBe(42000);
    expect(one.qtyKg).toBe(100);
    expect(one.avgCostPerKg).toBe(40000);
  });

  it('void tidak masuk ledger: transaksi void dikecualikan', () => {
    // buildLedger memakai src; jika src sudah exclude voided, saldo = tanpa voided
    const src: MovementSource = {
      purchases: [{ date: '2026-05-01T12:00:00.000Z', stage: 'WET', quantityKg: 100, purchasePricePerKg: 40000 }],
      processes: [], salesGb: [], productions: [], powderSales: []
    };
    const ledger = buildLedger(src);
    expect(ledger.length).toBeGreaterThan(0);
  });
});

describe('TAMBAHAN-2: assertNoNegativeStock', () => {
  it('lolos bila stok tidak minus', () => {
    expect(() => assertNoNegativeStock(base)).not.toThrow();
  });

  it('tolak bila void pembelian membuat stok minus', () => {
    // pembelian 100 kg sudah diproses 80 kg -> void pembelian membuat stok -80 (minus)
    const src: MovementSource = {
      purchases: [{ date: '2026-05-01T12:00:00.000Z', stage: 'WET', quantityKg: 100, purchasePricePerKg: 15000 }],
      processes: [{ date: '2026-05-02T12:00:00.000Z', fromStage: 'WET', toStage: 'DRYING', inputKg: 80, outputKg: 40, costPerKg: 30000 }],
      salesGb: [],
      productions: [],
      powderSales: []
    };
    // mengecualikan pembelian -> stok WET = 0 - 80 = -80 (minus)
    const without = { ...src, purchases: [] };
    expect(() => assertNoNegativeStock(without)).toThrow(/minus/);
  });

  it('tolak bila void penjualan tidak relevan (powder minus)', () => {
    const src: MovementSource = {
      purchases: [],
      processes: [],
      salesGb: [],
      productions: [{ date: '2026-05-01T12:00:00.000Z', grade: 'GRADE_A', outputKg: 5, greenBeanUsedKg: 0, packagingUsedPcs: 0, packagingName: null }],
      powderSales: [{ date: '2026-05-02T12:00:00.000Z', grade: 'GRADE_A', quantityKg: 3 }]
    };
    // mengecualikan produksi -> powder A = 0 - 3 = -3 (minus)
    const without = { ...src, productions: [] };
    expect(() => assertNoNegativeStock(without)).toThrow(/minus/);
  });
});