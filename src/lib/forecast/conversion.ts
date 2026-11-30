// FR-2.1: Konversi harga acuan ke satuan kerja tunggal Rp/kg (fungsi murni).
// Satuan asli: 'RP_KG' (Rupiah per kg) atau 'USD_TON' (US Dollar per ton).

export type PriceUnit = 'RP_KG' | 'USD_TON';

export interface ConversionResult {
  pricePerKg: number | null; // null bila kurs belum diatur
  reason?: string;
}

/**
 * Konversi harga acuan ke Rp/kg.
 * - RP_KG: pricePerKg = priceOriginal (tanpa konversi).
 * - USD_TON: pricePerKg = priceOriginal * usdToIdrRate / tonToKgFactor.
 *   Jika usdToIdrRate <= 0 atau belum diisi, kembalikan null + alasan.
 */
export function convertPriceToRpPerKg(
  priceOriginal: number,
  unitOriginal: PriceUnit,
  usdToIdrRate: number,
  tonToKgFactor: number
): ConversionResult {
  if (!Number.isFinite(priceOriginal) || priceOriginal <= 0) {
    return { pricePerKg: null, reason: 'Harga tidak valid (harus > 0).' };
  }
  if (unitOriginal === 'RP_KG') {
    return { pricePerKg: priceOriginal };
  }
  // USD_TON
  if (!Number.isFinite(usdToIdrRate) || usdToIdrRate <= 0) {
    return { pricePerKg: null, reason: 'Kurs belum diatur.' };
  }
  const factor = Number.isFinite(tonToKgFactor) && tonToKgFactor > 0 ? tonToKgFactor : 1000;
  return { pricePerKg: (priceOriginal * usdToIdrRate) / factor };
}