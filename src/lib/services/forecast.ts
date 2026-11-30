// FR-2.1 & FR-2.2: service peramalan — ambil data DB lalu panggil fungsi murni di /lib/forecast/.
import { prisma } from '@/lib/prisma';
import { toNum } from '@/lib/format';
import { getSettings } from './movements';
import { getStageBalances } from './purchases';
import { listPrices } from './prices';
import { listPowderSales } from './sales';
import { getPackaging } from './movements';
import { buildPriceForecastResult } from '@/lib/forecast/priceForecast';
import {
  aggregateWeekly,
  aggregateDaily,
  greenBeanRequirement,
  isStockoutRisk,
  isOverstock,
  hasEnoughData,
  movingAverageSeries
} from '@/lib/forecast/demand';

export interface PriceForecastResult {
  prices: Array<{ date: Date; pricePerKg: number }>;
  ses: { forecasts: number[]; nextForecast: number; mape: number | null; pointCount: number };
  naive: { forecasts: number[]; nextForecast: number; mape: number | null; pointCount: number };
  trend: 'NAIK' | 'TURUN' | 'STABIL';
  marginRisk: { status: 'AMAN' | 'WASPADA' | 'BAHAYA'; potentialProfit: number; potentialProfitPct: number };
  hpp: number;
  alpha: number;
  trendThreshold: number;
  minMargin: number;
  enoughData: boolean;
  kursMissing: boolean;
}

export async function computePriceForecast(): Promise<PriceForecastResult> {
  const settings = await getSettings();
  const alpha = Number(settings.ses_alpha) > 0 ? Number(settings.ses_alpha) : 0.3;
  const trendThreshold = Number(settings.trend_threshold_pct) >= 0 ? Number(settings.trend_threshold_pct) : 2.0;
  const minMargin = Number(settings.min_margin_pct) >= 0 ? Number(settings.min_margin_pct) : 5.0;
  const usdToIdrRate = Number(settings.usd_to_idr_rate);

  const prices = await listPrices();
  const priceSeries = prices.map((p) => p.pricePerKg);
  const enoughData = priceSeries.length >= 10;

  const balances = await getStageBalances();
  const greenBean = balances.find((b) => b.stage === 'GREEN_BEAN');
  const hpp = greenBean ? greenBean.avgCostPerKg : 0;

  const hasUsd = prices.some((p) => p.unitOriginal === 'USD_TON');

  const built = buildPriceForecastResult({
    priceSeries,
    usdToIdrRate,
    hasUsd,
    alpha,
    trendThreshold,
    minMargin,
    hpp
  });

  return {
    prices: prices.map((p) => ({ date: p.date, pricePerKg: p.pricePerKg })),
    ses: { forecasts: built.ses.forecasts, nextForecast: built.ses.nextForecast, mape: built.ses.mape, pointCount: built.ses.count },
    naive: { forecasts: built.naive.forecasts, nextForecast: built.naive.nextForecast, mape: built.naive.mape, pointCount: built.naive.count },
    trend: built.trend,
    marginRisk: built.marginRisk,
    hpp,
    alpha,
    trendThreshold,
    minMargin,
    enoughData: built.enoughData,
    kursMissing: built.kursMissing
  };
}

export interface DemandForecastResult {
  gradeA: DemandGradeResult;
  gradeB: DemandGradeResult;
  beanToPowderRatio: number;
  cornRatio: number;
  weeks: number;
  period: 'weekly' | 'daily';
}

export interface DemandGradeResult {
  series: number[];
  movingAverages: Array<{ n: number; value: number | null; enoughData: boolean }>;
  estimatedDemand: number; // kg per periode (MA terpilih, default n=5)
  greenBeanRequirement: number; // kg GB per periode
  currentStock: number; // kg bubuk (dari powder stock)
  stockoutRisk: boolean;
  overstock: boolean;
  powdersalesCount: number;
}

export async function computeDemandForecast(period: 'weekly' | 'daily' = 'weekly', weeks: number = 8): Promise<DemandForecastResult> {
  const settings = await getSettings();
  const beanToPowderRatio = Number(settings.bean_to_powder_ratio) > 0 ? Number(settings.bean_to_powder_ratio) : 0.85;
  const cornRatio = Number(settings.grade_b_corn_ratio) >= 0 ? Number(settings.grade_b_corn_ratio) : 0.30;

  const powderSales = await listPowderSales();
  const salesPoints = powderSales.map((s) => ({
    date: s.date.toISOString().slice(0, 10),
    grade: s.grade as 'GRADE_A' | 'GRADE_B',
    quantityKg: s.quantityKg
  }));

  // current stock bubuk per grade
  const powderStock = await (await import('./powder')).getPowderStock();
  const stockA = powderStock.balances.GRADE_A;
  const stockB = powderStock.balances.GRADE_B;

  const endDate = new Date();

  function buildGrade(grade: 'GRADE_A' | 'GRADE_B', currentStock: number): DemandGradeResult {
    const series =
      period === 'weekly'
        ? aggregateWeekly(salesPoints, weeks, grade, endDate)
        : aggregateDaily(salesPoints, weeks * 7, grade, endDate);
    const powdersalesCount = salesPoints.filter((s) => s.grade === grade).length;

    const mas: Array<{ n: number; value: number | null; enoughData: boolean }> = [3, 5, 7].map((n) => {
      const enough = hasEnoughData(series.length, n);
      const maSeries = enough ? movingAverageSeries(series, n) : [];
      const last = maSeries.length ? maSeries[maSeries.length - 1] : null;
      return { n, value: last, enoughData: enough };
    });

    // estimasi demand = MA n=5 jika cukup, else MA n terkecil yang cukup, else rata-rata seri
    let estimatedDemand = 0;
    const ma5 = mas.find((m) => m.n === 5);
    if (ma5 && ma5.enoughData && ma5.value !== null) estimatedDemand = ma5.value;
    else {
      const firstEnough = mas.find((m) => m.enoughData && m.value !== null);
      if (firstEnough && firstEnough.value !== null) estimatedDemand = firstEnough.value;
      else if (series.length > 0) estimatedDemand = series.reduce((a: number, b: number) => a + b, 0) / series.length;
    }

    const gbReq = greenBeanRequirement(estimatedDemand, beanToPowderRatio, grade, cornRatio);
    return {
      series,
      movingAverages: mas,
      estimatedDemand,
      greenBeanRequirement: gbReq,
      currentStock,
      stockoutRisk: isStockoutRisk(currentStock, estimatedDemand),
      overstock: isOverstock(currentStock, estimatedDemand),
      powdersalesCount
    };
  }

  return {
    gradeA: buildGrade('GRADE_A', stockA),
    gradeB: buildGrade('GRADE_B', stockB),
    beanToPowderRatio,
    cornRatio,
    weeks,
    period
  };
}