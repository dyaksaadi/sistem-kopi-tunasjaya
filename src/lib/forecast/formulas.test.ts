import { describe, it, expect } from 'vitest';
import {
  calculateSES,
  calculateNaive,
  calculateMA,
  calculateMAPE,
  gridSearchSES,
  gridSearchMA,
  classifyTrend,
  classifyMarginRisk,
  calculateWeightedAverageCost
} from './formulas';

describe('Modul Peramalan & SCM - Unit Test', () => {
  const sampleData = [45000, 47000, 46500, 48000, 49500];

  it('menghitung Single Exponential Smoothing dengan benar', () => {
    // data = [45000, 47000, 46500, 48000, 49500], alpha = 0,3
    // F(1)=45000; F(2)=45000; F(3)=45600; F(4)=45870; F(5)=46509; ramalan berikutnya F(6)=47406,3
    const { forecasts, nextForecast } = calculateSES(sampleData, 0.3);
    expect(forecasts).toHaveLength(5);
    expect(forecasts[0]).toBe(45000);
    expect(forecasts[1]).toBe(45000);
    expect(forecasts[2]).toBe(45600);
    expect(forecasts[3]).toBe(45870);
    expect(forecasts[4]).toBe(46509);
    expect(nextForecast).toBeCloseTo(47406.3, 5);
  });

  it('menghitung Naive Method dengan benar', () => {
    const { forecasts, nextForecast } = calculateNaive(sampleData);
    expect(forecasts).toEqual([45000, 45000, 47000, 46500, 48000]);
    expect(nextForecast).toBe(49500);
  });

  it('menghitung Moving Average dengan benar', () => {
    const { forecasts, nextForecast } = calculateMA(sampleData, 3);
    expect(forecasts).toHaveLength(5);
    // i=0,1,2: belum cukup n -> nilai aktual; i=3: (45000+47000+46500)/3=46166.67; i=4: (47000+46500+48000)/3=47166.67
    expect(forecasts[3]).toBeCloseTo(46166.67, 2);
    expect(forecasts[4]).toBeCloseTo(47166.67, 2);
    expect(nextForecast).toBeCloseTo(48000, 2);
  });

  it('menghitung MAPE SES (titik pertama dilewati): 4,6537%', () => {
    const actual = [100, 105, 110];
    const forecasted = [100, 100, 105];
    const { mape, count } = calculateMAPE(actual, forecasted, 1);
    // titik ke-2 & ke-3: |105-100|/105 + |110-105|/110 = 0,09307 /2 *100 = 4,6537%
    expect(mape).toBeCloseTo(4.6537, 3);
    expect(count).toBe(2);
  });

  it('menghitung MAPE Naive (semua titik): 3,1025%', () => {
    const actual = [100, 105, 110];
    const forecasted = [100, 100, 105];
    const { mape, count } = calculateMAPE(actual, forecasted, 0);
    // 3 titik: 0 + 0,04762 + 0,04545 = 0,09307 /3 *100 = 3,1025%
    expect(mape).toBeCloseTo(3.1025, 3);
    expect(count).toBe(3);
  });

  it('MAPE mengembalikan null bila tidak ada titik valid', () => {
    expect(calculateMAPE([0, 0], [1, 2], 0).mape).toBeNull();
    expect(calculateMAPE([], [], 0).mape).toBeNull();
    expect(calculateMAPE([0, 0], [1, 2], 0).count).toBe(0);
  });

  it('MAPE mengabaikan titik dengan aktual 0', () => {
    const { mape } = calculateMAPE([0, 100], [50, 100], 0);
    expect(mape).toBeCloseTo(0, 5);
  });

  it('melakukan Grid Search SES untuk mencari alpha terbaik', () => {
    const result = gridSearchSES(sampleData);
    expect(result.method).toBe('SES');
    expect(result.bestAlpha).toBeDefined();
    expect(result.bestMape).toBeDefined();
  });

  it('gridSearchSES memilih α dengan MAPE terkecil', () => {
    // data stasioner -> semua α sama; data yang mengikuti → α lebih besar lebih baik
    const r = gridSearchSES([100, 100, 100, 100, 100, 100]);
    // seri (semua 0) -> pilih α lebih kecil (0,1)
    expect(r.allResults.every((x) => x.mape === 0)).toBe(true);
    expect(r.bestAlpha).toBe(0.1);
  });

  it('gridSearchSES kasus seri memilih α lebih kecil', () => {
    // semua MAPE sama -> bestAlpha = 0,1 (pertama)
    const r = gridSearchSES([100, 100, 100, 100]);
    expect(r.bestAlpha).toBe(0.1);
  });

  it('gridSearchSES titik A=0 diabaikan di MAPE', () => {
    const r = gridSearchSES([100, 100, 0, 100, 100, 100]); // actual=0 di tengah diabaikan
    expect(Number.isFinite(r.bestMape)).toBe(true);
  });

  it('gridSearchSES selalu menghasilkan 9 kandidat α (0,1..0,9); kalibrasi memerlukan >=10 titik (dicek pemanggil)', () => {
    const r = gridSearchSES([1, 2, 3]);
    expect(r.allResults.length).toBe(9);
  });

  it('gridSearchMA n=3/5/7; n dengan data kurang dari n+1 dilewati dan ditandai', () => {
    const r = gridSearchMA([1, 2, 3, 4]); // 4 punkte -> n=3 ok (4>=4), n=5,7 dilewati
    expect(r.allResults.map((x) => x.parameter)).toContain('n = 3');
    expect(r.skippedN).toContain(5);
    expect(r.skippedN).toContain(7);
  });

  it('gridSearchMA kasus seri memilih n lebih kecil', () => {
    // data konstan -> semua n MAPE 0 -> bestN = 3
    const r = gridSearchMA([5, 5, 5, 5, 5, 5, 5, 5]);
    expect(r.bestN).toBe(3);
  });

  it('mengklasifikasikan tren harga dengan benar', () => {
    expect(classifyTrend(50000, 52000, 2)).toBe('NAIK');
    expect(classifyTrend(50000, 48000, 2)).toBe('TURUN');
    expect(classifyTrend(50000, 50500, 2)).toBe('STABIL');
  });

  it('mengklasifikasikan status risiko margin hpp vs harga', () => {
    const riskAman = classifyMarginRisk(55000, 45000, 5, 'NAIK');
    expect(riskAman.status).toBe('AMAN');

    const riskBahaya = classifyMarginRisk(42000, 45000, 5, 'TURUN');
    expect(riskBahaya.status).toBe('BAHAYA');
  });

  it('menghitung weighted average cost dengan benar', () => {
    const res = calculateWeightedAverageCost(100, 40000, 50, 46000);
    expect(res.newTotalQtyKg).toBe(150);
    expect(res.newAvgCostPerKg).toBe(42000);
  });
});
