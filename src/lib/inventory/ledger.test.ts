import { describe, it, expect } from 'vitest';
import { buildLedger, itemStatuses, powderBalances, stageBalances, packagingItemKey, type MovementSource } from './ledger';

// Data uji sejajar skenario seed: WET 500+320 masuk lalu 500 keluar proses -> sisa 320 kg.
const source: MovementSource = {
  purchases: [
    { date: '2026-05-01T12:00:00.000Z', stage: 'WET', quantityKg: 500, purchasePricePerKg: 15000 },
    { date: '2026-05-06T12:00:00.000Z', stage: 'WET', quantityKg: 320, purchasePricePerKg: 15500 },
    { date: '2026-05-08T12:00:00.000Z', stage: 'DRYING', quantityKg: 180, purchasePricePerKg: 32000 }
  ],
  processes: [
    {
      date: '2026-05-11T12:00:00.000Z',
      fromStage: 'WET',
      toStage: 'DRYING',
      inputKg: 500,
      outputKg: 200,
      costPerKg: 37500
    },
    {
      date: '2026-05-13T12:00:00.000Z',
      fromStage: 'DRYING',
      toStage: 'GREEN_BEAN',
      inputKg: 380,
      outputKg: 323,
      costPerKg: 41052.63
    }
  ],
  salesGb: [{ date: '2026-06-10T12:00:00.000Z', quantityKg: 60 }],
  productions: [
    {
      date: '2026-06-12T12:00:00.000Z',
      grade: 'GRADE_A',
      outputKg: 4,
      greenBeanUsedKg: 4.7,
      packagingUsedPcs: 16,
      packagingName: 'Pouch Aluminium Foil 250g'
    }
  ],
  powderSales: [{ date: '2026-06-13T12:00:00.000Z', grade: 'GRADE_A', quantityKg: 1 }]
};

describe('FR-1.1: Saldo per tahap dari replay mutasi', () => {
  it('menghitung saldo & harga beli rata-rata tertimbang tiap tahap', () => {
    const balances = stageBalances(source);
    const wet = balances.find((b) => b.stage === 'WET');
    const drying = balances.find((b) => b.stage === 'DRYING');
    const gb = balances.find((b) => b.stage === 'GREEN_BEAN');

    // WET: 500 + 320 - 500 = 320 kg, rata-rata tertimbang pembelian
    expect(wet?.qtyKg).toBe(320);
    expect(wet?.avgCostPerKg).toBeCloseTo((500 * 15000 + 320 * 15500) / 820, 2);

    // DRYING: 180 beli + 200 proses masuk - 380 proses keluar = 0 kg
    expect(drying?.qtyKg).toBe(0);

    // GREEN_BEAN: 323 masuk - 60 jual - 4,7 dipakai produksi
    expect(gb?.qtyKg).toBeCloseTo(323 - 60 - 4.7, 3);
    expect(gb?.avgCostPerKg).toBeCloseTo(41052.63, 2);
  });

  it('saldo bubuk = produksi dikurangi penjualan', () => {
    expect(powderBalances(source)).toEqual({ GRADE_A: 3, GRADE_B: 0 });
  });
});

describe('FR-1.3: Stock ledger masuk/keluar per tanggal', () => {
  it('mengagregasi masuk & keluar per tanggal dan item', () => {
    const rows = buildLedger(source);
    const wetOut = rows.find((r) => r.dateKey === '2026-05-11' && r.itemKey === 'WET');
    expect(wetOut).toMatchObject({ inQty: 0, outQty: 500, unit: 'KG' });

    const dryingIn = rows.find((r) => r.dateKey === '2026-05-11' && r.itemKey === 'DRYING');
    expect(dryingIn).toMatchObject({ inQty: 200, outQty: 0 });

    // Satu tanggal, banyak item -> dipisah per item
    const sameDay = rows.filter((r) => r.dateKey === '2026-05-11');
    expect(sameDay.map((r) => r.itemKey).sort()).toEqual(['DRYING', 'WET']);
  });

  it('saldo akhir ledger = saldo replay per tahap', () => {
    const rows = buildLedger(source);
    const balanceOf = (itemKey: string) =>
      rows.filter((r) => r.itemKey === itemKey).reduce((sum, r) => sum + r.inQty - r.outQty, 0);

    for (const b of stageBalances(source)) {
      expect(balanceOf(b.stage)).toBeCloseTo(b.qtyKg, 6);
    }
  });

  it('filter item dan rentang tanggal bekerja', () => {
    const onlyGb = buildLedger(source, { itemKey: 'GREEN_BEAN' });
    expect(onlyGb.every((r) => r.itemKey === 'GREEN_BEAN')).toBe(true);

    const june = buildLedger(source, { from: '2026-06-01', to: '2026-06-30' });
    expect(june.length).toBeGreaterThan(0);
    expect(june.every((r) => r.dateKey >= '2026-06-01' && r.dateKey <= '2026-06-30')).toBe(true);

    const mayToJune = buildLedger(source, { from: '2026-05-01', to: '2026-05-31' });
    expect(mayToJune.every((r) => r.dateKey < '2026-06-01')).toBe(true);
  });

  it('kemasan terpakai tercatat dalam satuan pcs', () => {
    const rows = buildLedger(source, { itemKey: packagingItemKey('Pouch Aluminium Foil 250g') });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ unit: 'PCS', inQty: 0, outQty: 16 });
  });
});

describe('FR-1.3: Peringatan batas minimum per item', () => {
  const limits = [
    { itemKey: 'WET', minLimit: 200 },
    { itemKey: 'GREEN_BEAN', minLimit: 100 },
    { itemKey: 'POWDER_A', minLimit: 10 },
    { itemKey: packagingItemKey('Pouch Aluminium Foil 250g'), minLimit: 100 }
  ];
  const packaging = [{ id: 'p1', name: 'Pouch Aluminium Foil 250g', quantity: 404 }];

  it('memberi level amber (mendekati) dan red (di bawah) per item', () => {
    const statuses = itemStatuses(source, limits, packaging);
    const byKey = new Map(statuses.map((s) => [s.itemKey, s]));

    // 320 kg vs batas 200 -> >= 120% batas -> Aman
    expect(byKey.get('WET')?.alert).toBe('OK');
    // green bean 258,3 kg vs batas 100 -> Aman
    expect(byKey.get('GREEN_BEAN')?.alert).toBe('OK');
    // bubuk A 3 kg vs batas 10 -> di bawah batas -> RED
    expect(byKey.get('POWDER_A')?.alert).toBe('RED');
    // kemasan 404 pcs vs batas 100 -> Aman
    expect(byKey.get(packagingItemKey('Pouch Aluminium Foil 250g'))?.alert).toBe('OK');
  });

  it('item tanpa batas -> tanpa peringatan (null)', () => {
    const statuses = itemStatuses(source, [], packaging);
    expect(statuses.every((s) => s.alert === null)).toBe(true);
    expect(statuses.every((s) => s.minLimit === null)).toBe(true);
  });

  it('level amber muncul saat stok mendekati batas (100% - 120% batas)', () => {
    const nearLimit = itemStatuses(
      { ...source, purchases: [{ date: '2026-06-01T12:00:00.000Z', stage: 'WET', quantityKg: 210, purchasePricePerKg: 15000 }] },
      [{ itemKey: 'WET', minLimit: 200 }],
      []
    );
    expect(nearLimit.find((s) => s.itemKey === 'WET')?.alert).toBe('AMBER');
  });
});
