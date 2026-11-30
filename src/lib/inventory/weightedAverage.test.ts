import { describe, it, expect } from 'vitest';
import { calculateWeightedAverageCost, calculateProcessShrinkage, replayStock, type StockEvent } from './weightedAverage';

describe('Weighted Average Cost & Inventory Service - Unit Test', () => {
  it('menghitung rata-rata tertimbang pembelian baru dengan benar', () => {
    // Stok awal: 100 kg @ Rp 40.000
    // Pembelian baru: 50 kg @ Rp 46.000
    // Total nilai = (100 * 40000) + (50 * 46000) = 4.000.000 + 2.300.000 = 6.300.000
    // Total Qty = 150 kg -> Rata-rata = 6.300.000 / 150 = 42.000
    const res = calculateWeightedAverageCost(100, 40000, 50, 46000);
    expect(res.totalQuantityKg).toBe(150);
    expect(res.averageCostPerKg).toBe(42000);
  });

  it('menghitung susut proses dan kenaikan harga pokok per kg dengan benar', () => {
    // Input 500 kg kopi basah @ Rp 15.000 = Rp 7.500.000 total nilai
    // Output 200 kg kopi jemur (susut 300 kg / 60%)
    // Harga pokok baru per kg = 7.500.000 / 200 = Rp 37.500
    const res = calculateProcessShrinkage(500, 200, 15000);
    expect(res.shrinkageKg).toBe(300);
    expect(res.shrinkagePct).toBe(60);
    expect(res.newCostPerKg).toBe(37500);
  });

  it('FR-1.1: pembelian berurutan menghasilkan rata-rata tertimbang yang benar', () => {
    // 500 kg @15.000 lalu 320 kg @15.500
    // nilai = 7.500.000 + 4.960.000 = 12.460.000; qty = 820 -> 15.195,1220...
    const s = replayStock([
      { date: '2026-11-01', kind: 'purchase', stage: 'WET', qtyKg: 500, costPerKg: 15000 },
      { date: '2026-11-05', kind: 'purchase', stage: 'WET', qtyKg: 320, costPerKg: 15500 }
    ]);
    expect(s.qtyKg).toBe(820);
    expect(s.avgCostPerKg).toBeCloseTo(12460000 / 820, 6);
  });

  it('FR-1.1: susut menaikkan harga pokok per kg pada tahap berikutnya', () => {
    // 500 kg @15.000 masuk jemur, keluar 200 kg -> 37.500/kg (biaya terbawa)
    const events: StockEvent[] = [
      { date: '2026-11-01', kind: 'purchase', stage: 'WET', qtyKg: 500, costPerKg: 15000 },
      { date: '2026-11-03', kind: 'process_out', stage: 'WET', qtyKg: 500 },
      { date: '2026-11-03', kind: 'process_in', stage: 'DRYING', qtyKg: 200, costPerKg: 37500 }
    ];
    const wet = replayStock(events.filter((e) => e.stage === 'WET'));
    const drying = replayStock(events.filter((e) => e.stage === 'DRYING'));
    expect(wet.qtyKg).toBe(0);
    expect(wet.avgCostPerKg).toBe(0); // stok habis -> rata-rata 0
    expect(drying.qtyKg).toBe(200);
    expect(drying.avgCostPerKg).toBe(37500);
  });

  it('FR-1.1: penjualan tidak mengubah rata-rata harga beli', () => {
    const events: StockEvent[] = [
      { date: '2026-11-01', kind: 'purchase', stage: 'WET', qtyKg: 100, costPerKg: 40000 },
      { date: '2026-11-02', kind: 'purchase', stage: 'WET', qtyKg: 50, costPerKg: 46000 },
      { date: '2026-11-06', kind: 'sale', stage: 'WET', qtyKg: 60 } // keluar, rata-rata tetap 42.000
    ];
    const s = replayStock(events);
    expect(s.qtyKg).toBe(90);
    expect(s.avgCostPerKg).toBe(42000);
    expect(s.totalValue).toBe(90 * 42000);
  });

  it('FR-1.1: replay mengabaikan mutasi setelah tanggal `until`', () => {
    const events: StockEvent[] = [
      { date: '2026-11-01', kind: 'purchase', stage: 'WET', qtyKg: 100, costPerKg: 40000 },
      { date: '2026-11-10', kind: 'purchase', stage: 'WET', qtyKg: 100, costPerKg: 50000 }
    ];
    const s = replayStock(events, new Date('2026-11-05'));
    expect(s.qtyKg).toBe(100);
    expect(s.avgCostPerKg).toBe(40000);
  });

  it('FR-1.1: stok negatif tidak mungkin (dibatasi nol)', () => {
    const s = replayStock([{ date: '2026-11-01', kind: 'sale', stage: 'GREEN_BEAN', qtyKg: 50 }]);
    expect(s.qtyKg).toBe(0);
    expect(s.avgCostPerKg).toBe(0);
  });
});
