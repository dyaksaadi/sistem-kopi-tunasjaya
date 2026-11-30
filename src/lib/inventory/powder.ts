// FR-1.2: Saldo stok Kopi Ndeso Grade A / Grade B (murni, tanpa DB).
// Saldo = Σ hasil produksi − Σ penjualan per grade.

export type PowderGrade = 'GRADE_A' | 'GRADE_B';

export interface PowderMovement {
  grade: PowderGrade;
  quantityKg: number;
}

export function powderBalance(
  productions: PowderMovement[],
  sales: PowderMovement[]
): Record<PowderGrade, number> {
  const balance: Record<PowderGrade, number> = { GRADE_A: 0, GRADE_B: 0 };
  for (const p of productions) balance[p.grade] += p.quantityKg;
  for (const s of sales) balance[s.grade] -= s.quantityKg;
  return balance;
}

/**
 * Kebutuhan green bean (kg) untuk menghasilkan `outputKg` bubuk
 * memakai rasio konversi yang diatur Owner (default 0,85 — lihat docs/OPEN_QUESTIONS.md).
 */
export function greenBeanNeeded(outputKg: number, ratio: number): number {
  if (!Number.isFinite(outputKg) || !Number.isFinite(ratio) || ratio <= 0) return 0;
  return Math.round((outputKg / ratio) * 1000) / 1000;
}
