// FR-2.2: Peramalan permintaan Kopi Ndeso (fungsi murni, tanpa DB).
// Agregasi mingguan (Senin) dengan nol untuk periode tanpa penjualan.

export interface PowderSalePoint {
  date: string; // YYYY-MM-DD (WIB key)
  grade: 'GRADE_A' | 'GRADE_B';
  quantityKg: number;
}

/** Tanggal (Date) → kunci WIB YYYY-MM-DD. */
function utcKey(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Hari dalam minggu: 0=Min … 6=Sab. Senin = 1. */
function dayOfWeek(date: Date): number {
  return date.getDay();
}

/** Tanggal Senin dari minggu yang memuat `date` (WIB). */
export function weekStartMonday(date: Date | string): Date {
  // Kerja dalam UTC (tanggal dianggap UTC midnight) agar konsisten lintas zona.
  const d = typeof date === 'string' ? new Date(`${date}T00:00:00.000Z`) : new Date(date);
  const utc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dow = utc.getUTCDay(); // 0=Min
  const offset = dow === 0 ? -6 : 1 - dow; // Senin
  const monday = new Date(utc);
  monday.setUTCDate(utc.getUTCDate() + offset);
  return monday;
}

/** Kunci YYYY-MM-DD dari Date. */
function dateKey(d: Date): string {
  return utcKey(d);
}

/**
 * Agregasi penjualan bubuk per minggu (Senin) per grade.
 * Minggu tanpa penjualan diisi 0 (tidak dilewati), agar MA tidak bias.
 * Mengembalikan array panjang `weeks` (minggu terbaru di akhir).
 */
export function aggregateWeekly(
  sales: PowderSalePoint[],
  weeks: number,
  grade: 'GRADE_A' | 'GRADE_B',
  endDate: Date | string
): number[] {
  const end = typeof endDate === 'string' ? new Date(`${endDate}T12:00:00.000Z`) : new Date(endDate);
  const endMonday = weekStartMonday(end);
  const result: number[] = new Array(weeks).fill(0);

  // bucket per minggu
  const buckets = new Map<string, number>();
  for (const s of sales) {
    if (s.grade !== grade) continue;
    const monday = weekStartMonday(s.date);
    const key = utcKey(monday);
    buckets.set(key, (buckets.get(key) ?? 0) + s.quantityKg);
  }

  for (let i = 0; i < weeks; i++) {
    const monday = new Date(endMonday);
    monday.setUTCDate(endMonday.getUTCDate() - (weeks - 1 - i) * 7);
    const key = dateKey(monday);
    result[i] = buckets.get(key) ?? 0;
  }
  return result;
}

/**
 * Agregasi penjualan bubuk per hari per grade (hari tanpa penjualan = 0).
 */
export function aggregateDaily(
  sales: PowderSalePoint[],
  days: number,
  grade: 'GRADE_A' | 'GRADE_B',
  endDate: Date | string
): number[] {
  const end = typeof endDate === 'string' ? new Date(`${endDate}T12:00:00.000Z`) : new Date(endDate);
  const result: number[] = new Array(days).fill(0);
  const buckets = new Map<string, number>();
  for (const s of sales) {
    if (s.grade !== grade) continue;
    buckets.set(s.date, (buckets.get(s.date) ?? 0) + s.quantityKg);
  }
  for (let i = 0; i < days; i++) {
    const d = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate()));
    d.setUTCDate(end.getUTCDate() - (days - 1 - i));
    const key = dateKey(d);
    result[i] = buckets.get(key) ?? 0;
  }
  return result;
}

/**
 * Moving Average sederhana untuk seri (rolling window n).
 * Mengembalikan array MA sepanjang data (periode awal null karena belum cukup titik).
 */
export function movingAverageSeries(data: number[], n: number): (number | null)[] {
  const out: (number | null)[] = new Array(data.length).fill(null);
  if (n <= 0 || data.length < n) return out;
  for (let i = n - 1; i < data.length; i++) {
    const slice = data.slice(i - n + 1, i + 1);
    out[i] = slice.reduce((a, b) => a + b, 0) / n;
  }
  return out;
}

/**
 * Estimasi kebutuhan green bean (kg) untuk menghasilkan `powderKg` bubuk.
 * Grade A: green bean = powderKg / beanToPowderRatio.
 * Grade B: hanya (1 - cornRatio) bagian yang kopi; green bean = powderKg * (1 - cornRatio) / beanToPowderRatio.
 */
export function greenBeanRequirement(
  powderKg: number,
  beanToPowderRatio: number,
  grade: 'GRADE_A' | 'GRADE_B',
  cornRatio: number
): number {
  if (!Number.isFinite(powderKg) || powderKg < 0) return 0;
  if (!Number.isFinite(beanToPowderRatio) || beanToPowderRatio <= 0) return 0;
  const kopiShare = grade === 'GRADE_B' ? 1 - cornRatio : 1;
  if (kopiShare < 0 || !Number.isFinite(kopiShare)) return 0;
  return Math.round((powderKg * kopiShare / beanToPowderRatio) * 1000) / 1000;
}

/** Potensi stockout: stok green bean < estimasi kebutuhan. */
export function isStockoutRisk(currentStockKg: number, estimatedDemandKg: number): boolean {
  if (!Number.isFinite(currentStockKg) || !Number.isFinite(estimatedDemandKg)) return false;
  return currentStockKg < estimatedDemandKg;
}

/** Indikasi penumpukan: stok > 2x estimasi kebutuhan (ambang dapat diubah). */
export function isOverstock(currentStockKg: number, estimatedDemandKg: number, factor: number = 2): boolean {
  if (!Number.isFinite(currentStockKg) || !Number.isFinite(estimatedDemandKg) || estimatedDemandKg <= 0) return false;
  return currentStockKg > estimatedDemandKg * factor;
}

/** Minimal periode data agar MA-n dapat dihitung (n+1 periode). */
export function hasEnoughData(periodCount: number, n: number): boolean {
  return periodCount >= n + 1;
}