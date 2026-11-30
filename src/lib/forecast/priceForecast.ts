// FR-2.1/FR-3.1: Pembentukan hasil peramalan harga (fungsi murni, tanpa DB).
// services/forecast.ts hanya mengambil data dari DB lalu memanggil fungsi ini.

import {
  calculateSES,
  calculateNaive,
  calculateMAPE,
  classifyTrend,
  classifyMarginRisk
} from './formulas';

export interface PriceForecastInput {
  priceSeries: number[];
  usdToIdrRate: number;
  hasUsd: boolean;
  alpha: number;
  trendThreshold: number;
  minMargin: number;
  hpp: number;
}

export interface PriceForecastResult {
  ses: { forecasts: number[]; nextForecast: number; mape: number | null; count: number };
  naive: { forecasts: number[]; nextForecast: number; mape: number | null; count: number };
  trend: 'NAIK' | 'TURUN' | 'STABIL';
  marginRisk: { status: 'AMAN' | 'WASPADA' | 'BAHAYA'; potentialProfit: number; potentialProfitPct: number };
  enoughData: boolean;
  kursMissing: boolean;
}

const MIN_POINTS = 10;

export function buildPriceForecastResult(input: PriceForecastInput): PriceForecastResult {
  const { priceSeries, usdToIdrRate, hasUsd, alpha, trendThreshold, minMargin, hpp } = input;
  const kursMissing = hasUsd && !(usdToIdrRate > 0);
  const enoughData = priceSeries.length >= MIN_POINTS;

  if (!enoughData) {
    return {
      ses: { forecasts: [], nextForecast: 0, mape: null, count: 0 },
      naive: { forecasts: [], nextForecast: 0, mape: null, count: 0 },
      trend: 'STABIL',
      marginRisk: { status: 'AMAN', potentialProfit: 0, potentialProfitPct: 0 },
      enoughData: false,
      kursMissing
    };
  }

  const sesRes = calculateSES(priceSeries, alpha);
  const naiveRes = calculateNaive(priceSeries);
  // rentang titik yang sama: titik pertama dikeluarkan untuk keduanya
  const sesMapeRes = calculateMAPE(priceSeries, sesRes.forecasts, 1);
  const naiveMapeRes = calculateMAPE(priceSeries, naiveRes.forecasts, 1);

  const lastPrice = priceSeries[priceSeries.length - 1];
  const trend = classifyTrend(lastPrice, sesRes.nextForecast, trendThreshold);
  const marginRisk = classifyMarginRisk(lastPrice, hpp, minMargin, trend);

  return {
    ses: { forecasts: sesRes.forecasts, nextForecast: sesRes.nextForecast, mape: sesMapeRes.mape, count: sesMapeRes.count },
    naive: { forecasts: naiveRes.forecasts, nextForecast: naiveRes.nextForecast, mape: naiveMapeRes.mape, count: naiveMapeRes.count },
    trend,
    marginRisk,
    enoughData: true,
    kursMissing
  };
}