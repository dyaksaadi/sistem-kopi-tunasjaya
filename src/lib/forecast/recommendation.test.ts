import { describe, it, expect } from 'vitest';
import { recommend, mapeBand } from './recommendation';

describe('FR-3.4: Rekomendasi berbasis aturan (semua kombinasi)', () => {
  const risks = ['AMAN', 'WASPADA', 'BAHAYA'] as const;
  const trends = ['NAIK', 'TURUN', 'STABIL'] as const;
  const mapes: Array<number | null> = [5, 15, 25, null]; // <10, 10-20, >20, null

  it('jumlah kombinasi = 36', () => {
    expect(risks.length * trends.length * mapes.length).toBe(36);
  });

  it('Bahaya + Tren turun -> jual sebagian stok', () => {
    for (const m of mapes) {
      const r = recommend('BAHAYA', 'TURUN', m);
      expect(r.text).toBe('Pertimbangkan menjual sebagian stok untuk menekan kerugian.');
    }
  });

  it('Aman + Tren naik + MAPE < 10% -> tahan stok', () => {
    const r = recommend('AMAN', 'NAIK', 5);
    expect(r.text).toBe('Pertimbangkan menahan stok.');
  });

  it('Aman + Tren naik + MAPE 10-20% -> default aman (tidak tahan stok)', () => {
    const r = recommend('AMAN', 'NAIK', 15);
    expect(r.text).toBe('Pantau harga harian');
    expect(r.reason).toContain('default aman');
  });

  it('Waspada atau Tren stabil -> pantau harga harian', () => {
    expect(recommend('WASPADA', 'NAIK', 5).text).toBe('Pantau harga harian, hindari menambah pembelian di harga tinggi.');
    expect(recommend('AMAN', 'STABIL', 5).text).toBe('Pantau harga harian, hindari menambah pembelian di harga tinggi.');
  });

  it('MAPE > 20% atau null menambahkan catatan keandalan rendah/belum dapat dinilai', () => {
    expect(recommend('AMAN', 'NAIK', 25).note).toContain('Keandalan model rendah');
    expect(recommend('AMAN', 'NAIK', null).note).toContain('belum dapat dinilai');
    expect(recommend('BAHAYA', 'TURUN', 5).note).toBeUndefined();
  });

  it('kombinasi tidak tercakup (Aman + tren turun) -> default aman "Pantau harga harian"', () => {
    const r = recommend('AMAN', 'TURUN', 5);
    expect(r.text).toBe('Pantau harga harian');
    expect(r.reason).toContain('default aman');
  });

  it('semua 36 kombinasi menghasilkan text non-kosong', () => {
    for (const risk of risks) {
      for (const trend of trends) {
        for (const m of mapes) {
          const r = recommend(risk, trend, m);
          expect(r.text.length).toBeGreaterThan(0);
          expect(r.reason.length).toBeGreaterThan(0);
        }
      }
    }
  });

  it('mapeBand: <10 BAIK, 10-20 CUKUP, >20 BURUK, null NULL', () => {
    expect(mapeBand(5)).toBe('BAIK');
    expect(mapeBand(15)).toBe('CUKUP');
    expect(mapeBand(25)).toBe('BURUK');
    expect(mapeBand(null)).toBe('NULL');
  });
});