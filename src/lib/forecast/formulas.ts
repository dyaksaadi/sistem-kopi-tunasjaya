/**
 * Service Logika Peramalan (SES, Naive, MA), MAPE, Grid Search, Tren, dan Status Risiko Margin.
 * Bebas dari library ML eksternal sesuai spesifikasi UTS SCM UD. Tunas Jaya.
 */

export interface ForecastPoint {
  actual: number;
  forecast: number;
}

export interface GridSearchResult {
  bestAlpha?: number;
  bestN?: number;
  bestMape: number;
  method: 'SES' | 'MA' | 'NAIVE';
  forecasts: number[];
  nextForecast: number;
  allResults: Array<{ parameter: string; mape: number }>;
  skippedN?: number[]; // n yang data kurang dari n+1 (data belum cukup)
}

// 1. Single Exponential Smoothing (SES)
export function calculateSES(data: number[], alpha: number): { forecasts: number[]; nextForecast: number } {
  if (data.length === 0) return { forecasts: [], nextForecast: 0 };
  const forecasts: number[] = [data[0]];
  for (let t = 1; t < data.length; t++) {
    const nextF = forecasts[t - 1] + alpha * (data[t - 1] - forecasts[t - 1]);
    forecasts.push(nextF);
  }
  const lastIndex = data.length - 1;
  const nextForecast = forecasts[lastIndex] + alpha * (data[lastIndex] - forecasts[lastIndex]);
  return { forecasts, nextForecast };
}

// 2. Naive Method
export function calculateNaive(data: number[]): { forecasts: number[]; nextForecast: number } {
  if (data.length === 0) return { forecasts: [], nextForecast: 0 };
  const forecasts: number[] = [data[0]];
  for (let t = 1; t < data.length; t++) {
    forecasts.push(data[t - 1]);
  }
  const nextForecast = data[data.length - 1];
  return { forecasts, nextForecast };
}

// 3. Moving Average (MA)
export function calculateMA(data: number[], n: number): { forecasts: number[]; nextForecast: number } {
  if (data.length === 0) return { forecasts: [], nextForecast: 0 };
  const forecasts: number[] = [];
  for (let i = 0; i < data.length; i++) {
    if (i < n) {
      forecasts.push(data[i]);
    } else {
      const slice = data.slice(i - n, i);
      const avg = slice.reduce((a, b) => a + b, 0) / n;
      forecasts.push(avg);
    }
  }
  const lastSlice = data.slice(Math.max(0, data.length - n));
  const nextForecast = lastSlice.reduce((a, b) => a + b, 0) / lastSlice.length;
  return { forecasts, nextForecast };
}

// 4. Mean Absolute Percentage Error (MAPE)
// Mengembalikan null bila tidak ada titik valid (agar UI tidak menampilkan akurasi palsu).
export function calculateMAPE(actual: number[], forecasted: number[], skipFirst: number = 0): { mape: number | null; count: number } {
  let sum = 0;
  let count = 0;
  for (let i = skipFirst; i < actual.length; i++) {
    if (actual[i] !== 0 && forecasted[i] !== undefined && !isNaN(forecasted[i])) {
      sum += Math.abs((actual[i] - forecasted[i]) / actual[i]);
      count++;
    }
  }
  return { mape: count === 0 ? null : (sum / count) * 100, count };
}

// 5. Grid Search SES (alpha 0.1 - 0.9)
export function gridSearchSES(data: number[]): GridSearchResult {
  let bestAlpha = 0.1;
  let minMape = Infinity;
  let bestForecasts: number[] = [];
  let bestNext = 0;
  const allResults: Array<{ parameter: string; mape: number }> = [];

  for (let alpha = 0.1; alpha <= 0.9; alpha += 0.1) {
    const currentAlpha = Math.round(alpha * 10) / 10;
    const { forecasts, nextForecast } = calculateSES(data, currentAlpha);
    const mape = calculateMAPE(data, forecasts).mape ?? 0;
    allResults.push({ parameter: `α = ${currentAlpha}`, mape });

    if (mape < minMape) {
      minMape = mape;
      bestAlpha = currentAlpha;
      bestForecasts = forecasts;
      bestNext = nextForecast;
    }
  }

  return {
    bestAlpha,
    bestMape: minMape,
    method: 'SES',
    forecasts: bestForecasts,
    nextForecast: bestNext,
    allResults,
  };
}

// 6. Grid Search Moving Average (n = 3, 5, 7)
export function gridSearchMA(data: number[]): GridSearchResult {
  const nValues = [3, 5, 7];
  let bestN = 3;
  let minMape = Infinity;
  let bestForecasts: number[] = [];
  let bestNext = 0;
  const allResults: Array<{ parameter: string; mape: number }> = [];
  const skippedN: number[] = [];

  for (const n of nValues) {
    if (data.length < n + 1) {
      skippedN.push(n); // data belum cukup (kurang dari n+1 periode), dilewati
      continue;
    }
    const { forecasts, nextForecast } = calculateMA(data, n);
    const mape = calculateMAPE(data, forecasts).mape ?? 0;
    allResults.push({ parameter: `n = ${n}`, mape });

    if (mape < minMape) {
      minMape = mape;
      bestN = n;
      bestForecasts = forecasts;
      bestNext = nextForecast;
    }
  }

  return {
    bestN,
    bestMape: minMape === Infinity ? 0 : minMape,
    method: 'MA',
    forecasts: bestForecasts,
    nextForecast: bestNext,
    allResults,
    skippedN,
  };
}

// 7. Klasifikasi Tren (Bandingkan ramalan vs harga terkini)
export function classifyTrend(currentPrice: number, nextForecast: number, thresholdPct: number = 2.0): 'NAIK' | 'TURUN' | 'STABIL' {
  if (currentPrice === 0) return 'STABIL';
  const pctChange = ((nextForecast - currentPrice) / currentPrice) * 100;
  if (pctChange > thresholdPct) return 'NAIK';
  if (pctChange < -thresholdPct) return 'TURUN';
  return 'STABIL';
}

// 8a. Label akurasi MAPE (FR-3.3)
export function classifyMape(mape: number | null): 'SANGAT_BAIK' | 'CUKUP' | 'PERLU_DISESUAIKAN' | null {
  if (mape === null) return null;
  if (mape < 10) return 'SANGAT_BAIK';
  if (mape <= 20) return 'CUKUP';
  return 'PERLU_DISESUAIKAN';
}

export function mapeLabel(mape: number | null): string {
  const c = classifyMape(mape);
  if (c === 'SANGAT_BAIK') return 'Akurasi sangat baik';
  if (c === 'CUKUP') return 'Cukup, gunakan hati-hati';
  if (c === 'PERLU_DISESUAIKAN') return 'Perlu disesuaikan';
  return 'Data belum cukup';
}

// 8. Status Risiko Margin HPP vs Harga Terkini
export function classifyMarginRisk(
  currentPrice: number,
  hpp: number,
  minMarginPct: number = 5.0,
  trend: 'NAIK' | 'TURUN' | 'STABIL' = 'STABIL'
): { status: 'AMAN' | 'WASPADA' | 'BAHAYA'; potentialProfit: number; potentialProfitPct: number } {
  const minTargetPrice = hpp * (1 + minMarginPct / 100);
  const potentialProfit = currentPrice - hpp;
  const potentialProfitPct = hpp > 0 ? (potentialProfit / hpp) * 100 : 0;

  let status: 'AMAN' | 'WASPADA' | 'BAHAYA' = 'AMAN';

  if (currentPrice < hpp) {
    status = 'BAHAYA';
  } else if (currentPrice < minTargetPrice || trend === 'TURUN') {
    status = 'WASPADA';
  } else {
    status = 'AMAN';
  }

  return { status, potentialProfit, potentialProfitPct };
}

// 9. Moving Weighted Average Cost (Harga Beli Rata-Rata Tertimbang)
export function calculateWeightedAverageCost(
  existingQtyKg: number,
  existingAvgCost: number,
  newPurchaseQtyKg: number,
  newPurchasePricePerKg: number
): { newTotalQtyKg: number; newAvgCostPerKg: number } {
  const newTotalQtyKg = existingQtyKg + newPurchaseQtyKg;
  if (newTotalQtyKg <= 0) return { newTotalQtyKg: 0, newAvgCostPerKg: 0 };

  const totalCost = (existingQtyKg * existingAvgCost) + (newPurchaseQtyKg * newPurchasePricePerKg);
  const newAvgCostPerKg = totalCost / newTotalQtyKg;
  return { newTotalQtyKg, newAvgCostPerKg };
}
