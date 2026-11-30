import { describe, it, expect } from 'vitest';
import {
  weekStartMonday,
  aggregateWeekly,
  aggregateDaily,
  movingAverageSeries,
  greenBeanRequirement,
  isStockoutRisk,
  isOverstock,
  hasEnoughData
} from './demand';

describe('FR-2.2: Agregasi mingguan (Senin, nol untuk minggu kosong)', () => {
  it('mengagregasi per minggu dengan nol untuk minggu tanpa penjualan', () => {
    // Minggu Senin 2026-11-02 dan 2026-11-09; penjualan hanya di minggu pertama
    const sales = [
      { date: '2026-11-03', grade: 'GRADE_A' as const, quantityKg: 2 },
      { date: '2026-11-04', grade: 'GRADE_A' as const, quantityKg: 3 }
    ];
    const end = new Date('2026-11-09T12:00:00.000Z');
    const series = aggregateWeekly(sales, 2, 'GRADE_A', end);
    // minggu 1 (Nov 2): 5 kg; minggu 2 (Nov 9): 0
    expect(series).toEqual([5, 0]);
  });

  it('grade B tidak tercampur dengan grade A', () => {
    const sales = [{ date: '2026-11-03', grade: 'GRADE_B' as const, quantityKg: 4 }];
    const end = new Date('2026-11-09T12:00:00.000Z');
    const seriesA = aggregateWeekly(sales, 2, 'GRADE_A', end);
    expect(seriesA).toEqual([0, 0]);
  });

  it('weekStartMonday: Senin dari tanggal apa pun', () => {
    // 2026-11-04 adalah Rabu → Senin 2026-11-02
    const m = weekStartMonday('2026-11-04');
    expect(m.toISOString().slice(0, 10)).toBe('2026-11-02');
    // Minggu 2026-11-08 (Sabtu) → Senin 2026-11-02? No, Senin 2026-11-02 adalah minggu sebelumnya; Sabtu 8 Nov → Senin 2 Nov (same week). Actually Monday of week containing Nov 8 is Nov 2.
    const m2 = weekStartMonday('2026-11-08');
    expect(m2.toISOString().slice(0, 10)).toBe('2026-11-02');
    // Senin 9 Nov → Senin 9 Nov
    const m3 = weekStartMonday('2026-11-09');
    expect(m3.toISOString().slice(0, 10)).toBe('2026-11-09');
  });
});

describe('FR-2.2: Agregasi harian (hari kosong = 0)', () => {
  it('mengisi 0 untuk hari tanpa penjualan', () => {
    const sales = [{ date: '2026-11-04', grade: 'GRADE_A' as const, quantityKg: 2 }];
    const end = new Date('2026-11-05T12:00:00.000Z');
    const series = aggregateDaily(sales, 3, 'GRADE_A', end);
    // Nov 3:0, Nov4:2, Nov5:0
    expect(series).toEqual([0, 2, 0]);
  });
});

describe('FR-2.2: Moving Average series', () => {
  it('MA n=3 rolling', () => {
    const data = [2, 4, 6, 8, 10];
    const ma = movingAverageSeries(data, 3);
    // i=2: (2+4+6)/3=4; i=3: (4+6+8)/3=6; i=4: (6+8+10)/3=8
    expect(ma[0]).toBeNull();
    expect(ma[1]).toBeNull();
    expect(ma[2]).toBe(4);
    expect(ma[3]).toBe(6);
    expect(ma[4]).toBe(8);
  });

  it('data kurang dari n: semua null', () => {
    const ma = movingAverageSeries([1, 2], 3);
    expect(ma.every((v) => v === null)).toBe(true);
  });
});

describe('FR-2.2: Konversi kebutuhan ke green bean', () => {
  it('Grade A: kg GB = kg bubuk / rasio', () => {
    // 4 kg bubuk / 0,85 = 4,706 kg
    expect(greenBeanRequirement(4, 0.85, 'GRADE_A', 0.3)).toBe(4.706);
  });

  it('Grade B: hanya (1 - cornRatio) bagian yang kopi', () => {
    // 3 kg bubuk, 30% jagung → 2,1 kg kopi; /0,85 = 2,471 kg GB
    expect(greenBeanRequirement(3, 0.85, 'GRADE_B', 0.3)).toBe(2.471);
  });

  it('rasio tidak valid -> 0', () => {
    expect(greenBeanRequirement(4, 0, 'GRADE_A', 0.3)).toBe(0);
  });
});

describe('FR-2.2: Stockout & penumpukan', () => {
  it('stockout jika stok < estimasi', () => {
    expect(isStockoutRisk(10, 20)).toBe(true);
    expect(isStockoutRisk(20, 10)).toBe(false);
    expect(isStockoutRisk(20, 20)).toBe(false);
  });

  it('penumpukan jika stok > 2x estimasi', () => {
    expect(isOverstock(50, 10)).toBe(true);
    expect(isOverstock(15, 10)).toBe(false);
  });

  it('hasEnoughData: minimal n+1 periode', () => {
    expect(hasEnoughData(4, 3)).toBe(true);
    expect(hasEnoughData(3, 3)).toBe(false);
  });
});