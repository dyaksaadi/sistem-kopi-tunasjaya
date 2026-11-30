// FR-3.4: Rekomendasi berbasis aturan (fungsi murni, bukan AI).
// Kombinasi: 3 status risiko × 3 tren × 4 kondisi MAPE (<10%, 10-20%, >20%, null).

export type RiskStatus = 'AMAN' | 'WASPADA' | 'BAHAYA';
export type Trend = 'NAIK' | 'TURUN' | 'STABIL';
export type MapeBand = 'BAIK' | 'CUKUP' | 'BURUK' | 'NULL';

export interface Recommendation {
  text: string;
  reason: string;
  note?: string; // catatan keandalan rendah/belum dapat dinilai
}

export function mapeBand(mape: number | null): MapeBand {
  if (mape === null) return 'NULL';
  if (mape < 10) return 'BAIK';
  if (mape <= 20) return 'CUKUP';
  return 'BURUK';
}

export function recommend(
  risk: RiskStatus,
  trend: Trend,
  mape: number | null
): Recommendation {
  const band = mapeBand(mape);
  const lowReliability = band === 'BURUK' || band === 'NULL';

  let text = 'Pantau harga harian';
  let reason = 'Kondisi tidak termasuk aturan eksplisit; default aman.';

  // Aturan eksplisit
  if (risk === 'BAHAYA' && trend === 'TURUN') {
    text = 'Pertimbangkan menjual sebagian stok untuk menekan kerugian.';
    reason = 'Risiko bahaya dan tren turun: harga terkini di bawah harga beli rata-rata dan tren menurun.';
  } else if (risk === 'AMAN' && trend === 'NAIK' && band === 'BAIK') {
    text = 'Pertimbangkan menahan stok.';
    reason = 'Risiko aman, tren naik, dan MAPE < 10%: model andal dan harga membaik.';
  } else if (risk === 'WASPADA' || trend === 'STABIL') {
    text = 'Pantau harga harian, hindari menambah pembelian di harga tinggi.';
    reason = 'Kondisi waspada atau tren stabil: jangan tambah pembelian di harga tinggi.';
  }

  const note = lowReliability
    ? band === 'NULL'
      ? 'Keandalan model belum dapat dinilai (MAPE null). Rekomendasi hanya indikatif.'
      : 'Keandalan model rendah (MAPE > 20%). Rekomendasi hanya indikatif.'
    : undefined;

  return { text, reason, note };
}