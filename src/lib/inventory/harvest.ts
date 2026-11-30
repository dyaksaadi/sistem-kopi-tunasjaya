// FR-1.5: Realisasi musim panen vs target (murni, tanpa DB).
import { wibDateKey } from '../format';

export interface HarvestProgress {
  pct: number; // persentase pencapaian, dibulatkan 1 desimal
  realizedKg: number;
  targetKg: number;
}

export function harvestProgress(realizedKg: number, targetKg: number): HarvestProgress {
  const pct = targetKg > 0 ? Math.round((realizedKg / targetKg) * 1000) / 10 : 0;
  return { pct, realizedKg, targetKg };
}

/**
 * Realisasi musim panen = total kg pembelian dari petani
 * yang jatuh dalam rentang tanggal musim panen (asumsi, lihat docs/OPEN_QUESTIONS.md).
 */
export function realizedKgInWindow(
  purchases: Array<{ date: Date | string; quantityKg: number }>,
  startDateKey: string,
  endDateKey: string
): number {
  return purchases
    .filter((p) => {
      const key = wibDateKey(p.date);
      return key >= startDateKey && key <= endDateKey;
    })
    .reduce((sum, p) => sum + p.quantityKg, 0);
}
