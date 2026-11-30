// FR-1.3: Peringatan batas minimum (reorder point) per item.
// Level: RED (di bawah batas), AMBER (mendekati batas), OK (aman).
// `null` = batas belum diatur Owner (tidak ada peringatan).

export type StockAlertLevel = 'OK' | 'AMBER' | 'RED';

export function stockAlertLevel(
  qtyKg: number,
  minLimit: number | null | undefined
): StockAlertLevel | null {
  if (minLimit == null || minLimit <= 0) return null;
  if (qtyKg < minLimit) return 'RED';
  if (qtyKg < minLimit * 1.2) return 'AMBER'; // mendekati batas (kurang dari 120% batas)
  return 'OK';
}

export const ALERT_LABEL: Record<StockAlertLevel, string> = {
  OK: 'Aman',
  AMBER: 'Mendekati batas',
  RED: 'Di bawah batas'
};
