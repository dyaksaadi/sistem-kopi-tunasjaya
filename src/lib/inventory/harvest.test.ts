import { describe, it, expect } from 'vitest';
import { harvestProgress, realizedKgInWindow } from './harvest';

describe('FR-1.5: Realisasi musim panen vs target', () => {
  it('menghitung persentase pencapaian', () => {
    const p = harvestProgress(1250, 5000);
    expect(p.pct).toBe(25);
    expect(p.realizedKg).toBe(1250);
    expect(p.targetKg).toBe(5000);
  });

  it('dibulatkan 1 desimal', () => {
    expect(harvestProgress(1, 3).pct).toBe(33.3);
  });

  it('target nol -> persentase nol (tanpa pembagian nol)', () => {
    expect(harvestProgress(100, 0).pct).toBe(0);
  });

  it('realisasi melebihi target -> di atas 100%', () => {
    expect(harvestProgress(6000, 5000).pct).toBe(120);
  });
});

describe('FR-1.5: Realisasi = kg pembelian petani dalam rentang musim panen', () => {
  const purchases = [
    { date: '2026-04-20T12:00:00.000Z', quantityKg: 500 }, // sebelum musim
    { date: '2026-05-01T12:00:00.000Z', quantityKg: 320 }, // hari pertama
    { date: '2026-05-20T12:00:00.000Z', quantityKg: 180 },
    { date: '2026-06-15T12:00:00.000Z', quantityKg: 60 } // setelah musim
  ];

  it('menjumlahkan hanya pembelian di dalam rentang (inklusif)', () => {
    expect(realizedKgInWindow(purchases, '2026-05-01', '2026-06-15')).toBe(560);
  });

  it('rentang tanpa pembelian -> realisasi nol', () => {
    expect(realizedKgInWindow(purchases, '2027-01-01', '2027-03-31')).toBe(0);
  });

  it('tanpa data pembelian -> realisasi nol', () => {
    expect(realizedKgInWindow([], '2026-05-01', '2026-06-15')).toBe(0);
  });
});
