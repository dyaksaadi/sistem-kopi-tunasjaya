import { describe, it, expect } from 'vitest';
import { buildPriceForecastResult } from './priceForecast';

describe('FR-2.1/FR-3.1: buildPriceForecastResult (fungsi murni)', () => {
  const series = Array.from({ length: 12 }, (_, i) => 45000 + i * 500);

  it('rentang titik sama untuk SES dan Naive (count dan tanggal sama)', () => {
    const res = buildPriceForecastResult({
      priceSeries: series,
      usdToIdrRate: 0,
      hasUsd: false,
      alpha: 0.3,
      trendThreshold: 2,
      minMargin: 5,
      hpp: 40000
    });
    expect(res.ses.count).toBe(res.naive.count);
    expect(res.ses.count).toBe(series.length - 1); // titik pertama dikeluarkan
    expect(res.enoughData).toBe(true);
  });

  it('MAPE null bila < 10 titik', () => {
    const res = buildPriceForecastResult({
      priceSeries: [1, 2, 3, 4, 5],
      usdToIdrRate: 0,
      hasUsd: false,
      alpha: 0.3,
      trendThreshold: 2,
      minMargin: 5,
      hpp: 1
    });
    expect(res.enoughData).toBe(false);
    expect(res.ses.mape).toBeNull();
    expect(res.naive.mape).toBeNull();
  });

  it('kurs belum diatur -> kursMissing true', () => {
    const res = buildPriceForecastResult({
      priceSeries: series,
      usdToIdrRate: 0,
      hasUsd: true,
      alpha: 0.3,
      trendThreshold: 2,
      minMargin: 5,
      hpp: 40000
    });
    expect(res.kursMissing).toBe(true);
  });

  it('kurs diatur -> kursMissing false', () => {
    const res = buildPriceForecastResult({
      priceSeries: series,
      usdToIdrRate: 15000,
      hasUsd: true,
      alpha: 0.3,
      trendThreshold: 2,
      minMargin: 5,
      hpp: 40000
    });
    expect(res.kursMissing).toBe(false);
  });
});