// FR-3.2: Kalibrasi (grid search) parameter SES & MA, simpan riwayat, override manual.
import { prisma } from '@/lib/prisma';
import { toNum } from '@/lib/format';
import { getSettings } from './movements';
import { gridSearchSES, gridSearchMA } from '@/lib/forecast/formulas';

export interface CalibrationCandidate {
  parameter: string;
  mape: number;
}

export interface CalibrationResult {
  method: 'SES' | 'MA';
  bestParameter: string;
  bestMape: number;
  allResults: CalibrationCandidate[];
  dataPoints: number;
  applied: boolean;
}

export interface CalibrationHistoryView {
  id: string;
  date: Date;
  modelType: string;
  parameters: string;
  mape: number;
  applied: boolean;
}

function seriesFromPrices(prices: number[]): number[] {
  return prices;
}

export async function runCalibration(
  method: 'SES' | 'MA',
  prices: number[],
  userId: string
): Promise<CalibrationResult> {
  if (prices.length < 10) {
    throw new Error('Data belum cukup — minimal 10 titik harga untuk kalibrasi.');
  }
  const result = method === 'SES' ? gridSearchSES(prices) : gridSearchMA(prices);
  // seri: pilih parameter dengan MAPE terkecil; jika seri, pilih α/n yang lebih kecil
  // gridSearchSES/MA sudah memilih yang pertama (lebih kecil) karena iterasi naik
  const bestParameter = result.allResults.reduce((best, cur) =>
    cur.mape < best.mape ? cur : best
  ).parameter;

  // catat riwayat (status: belum diterapkan)
  await prisma.calibrationHistory.create({
    data: {
      modelType: method,
      parameters: bestParameter,
      mape: result.bestMape,
      applied: false,
      runner: userId,
      dataPoints: prices.length
    }
  });

  return {
    method,
    bestParameter,
    bestMape: result.bestMape,
    allResults: result.allResults,
    dataPoints: prices.length,
    applied: false
  };
}

export async function applyCalibration(method: 'SES' | 'MA', parameter: string, userId: string): Promise<void> {
  // parse parameter -> setting key
  if (method === 'SES') {
    const m = parameter.match(/α\s*=\s*([\d.]+)/);
    if (!m) throw new Error('Parameter tidak valid.');
    const alpha = Number(m[1]);
    if (!Number.isFinite(alpha) || alpha <= 0 || alpha >= 1) throw new Error('α harus antara 0 dan 1.');
    await prisma.setting.upsert({
      where: { key: 'ses_alpha' },
      update: { value: String(alpha) },
      create: { key: 'ses_alpha', value: String(alpha) }
    });
  } else {
    const m = parameter.match(/n\s*=\s*(\d+)/);
    if (!m) throw new Error('Parameter tidak valid.');
    const n = Number(m[1]);
    if (![3, 5, 7].includes(n)) throw new Error('n harus 3, 5, atau 7.');
    await prisma.setting.upsert({
      where: { key: 'ma_n' },
      update: { value: String(n) },
      create: { key: 'ma_n', value: String(n) }
    });
  }
  // tandai riwayat terakhir sebagai diterapkan
  const last = await prisma.calibrationHistory.findFirst({
    where: { modelType: method },
    orderBy: { date: 'desc' }
  });
  if (last) {
    await prisma.calibrationHistory.update({ where: { id: last.id }, data: { applied: true } });
  }
}

export async function overrideParameter(method: 'SES' | 'MA', value: number, userId: string): Promise<void> {
  if (method === 'SES') {
    if (!Number.isFinite(value) || value <= 0 || value >= 1) throw new Error('α harus antara 0 dan 1.');
    await prisma.setting.upsert({
      where: { key: 'ses_alpha' },
      update: { value: String(value) },
      create: { key: 'ses_alpha', value: String(value) }
    });
  } else {
    if (![3, 5, 7].includes(value)) throw new Error('n harus 3, 5, atau 7.');
    await prisma.setting.upsert({
      where: { key: 'ma_n' },
      update: { value: String(value) },
      create: { key: 'ma_n', value: String(value) }
    });
  }
  await prisma.calibrationHistory.create({
    data: {
      modelType: method,
      parameters: method === 'SES' ? `α = ${value}` : `n = ${value}`,
      mape: 0,
      applied: true,
      runner: userId,
      dataPoints: 0
    }
  });
}

export async function listCalibrationHistory(): Promise<CalibrationHistoryView[]> {
  const rows = await prisma.calibrationHistory.findMany({ orderBy: { date: 'desc' } });
  return rows.map((r) => ({
    id: r.id,
    date: r.date,
    modelType: r.modelType,
    parameters: r.parameters,
    mape: r.mape,
    applied: r.applied
  }));
}