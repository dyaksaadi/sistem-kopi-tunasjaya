import { describe, it, expect } from 'vitest';
import { parseCsv, serializeCsv, csvTemplate, CSV_HEADERS } from './csv';

describe('FR-1.4: Import/Export CSV (kompatibel Google Sheets)', () => {
  it('parse pembelian: header jelas + validasi baris', () => {
    const csv = [
      'date,supplier,stage,quantity_kg,price_per_kg,payment_method',
      '2026-11-01,Pak Slamet,WET,150,15000,TUNAI',
      '2026-11-02,Bu Sukarti,DRYING,80,32000,TRANSFER'
    ].join('\n');
    const res = parseCsv('PEMBELIAN', csv);
    expect(res.ok).toBe(true);
    expect(res.rows).toHaveLength(2);
    expect(res.rows[0].supplier).toBe('Pak Slamet');
    expect(res.rows[1].quantity_kg).toBe('80');
  });

  it('parse menolak tahap yang tidak valid dan menampilkan nomor baris', () => {
    const csv = [
      'date,supplier,stage,quantity_kg,price_per_kg,payment_method',
      '2026-11-01,Pak Slamet,BAKAR,150,15000,TUNAI'
    ].join('\n');
    const res = parseCsv('PEMBELIAN', csv);
    expect(res.ok).toBe(false);
    expect(res.errors[0]).toContain('Baris 2');
  });

  it('parse menolak CSV tanpa kolom wajib', () => {
    const res = parseCsv('PEMBELIAN', 'date,supplier\n2026-11-01,Pak Slamet');
    expect(res.ok).toBe(false);
    expect(res.errors[0]).toContain('stage');
  });

  it('parse proses menolak output melebihi input', () => {
    const csv = [
      'date,from_stage,to_stage,input_kg,output_kg',
      '2026-11-01,WET,DRYING,100,150'
    ].join('\n');
    const res = parseCsv('PROSES', csv);
    expect(res.ok).toBe(false);
    expect(res.errors[0]).toContain('melebihi');
  });

  it('round-trip: serialize lalu parse kembali menghasilkan data sama', () => {
    const rows = [
      {
        date: '2026-11-01',
        customer: 'PT Kapal Api Surabaya',
        quantity_kg: '60',
        price_per_kg: '49000',
        scale_shrinkage_kg: '12',
        notes: 'Potongan timbangan 12 kg di PT'
      }
    ];
    const text = serializeCsv('PENJUALAN_GB', rows);
    expect(text.startsWith('\uFEFF')).toBe(true); // UTF-8 BOM untuk Google Sheets/Excel
    const back = parseCsv('PENJUALAN_GB', text);
    expect(back.ok).toBe(true);
    expect(back.rows[0]).toEqual(rows[0]);
  });

  it('template memuat header resmi + baris contoh yang tervalidasi', () => {
    for (const type of Object.keys(CSV_HEADERS) as (keyof typeof CSV_HEADERS)[]) {
      const template = csvTemplate(type);
      const firstLine = template.replace(/^\uFEFF/, '').split(/\r?\n/)[0];
      expect(firstLine.split(',')).toEqual(CSV_HEADERS[type]);
      const res = parseCsv(type, template);
      expect(res.ok, `${type}: ${res.errors.join(' | ')}`).toBe(true);
      expect(res.rows).toHaveLength(1);
    }
  });

  it('parse penjualan bubuk: kanal & grade divalidasi', () => {
    const csv = [
      'date,grade,quantity_kg,channel,customer_name,selling_price',
      '2026-11-01,GRADE_A,5,TOKO,-,60000',
      '2026-11-02,GRADE_A,5,PASAR,-,60000'
    ].join('\n');
    const res = parseCsv('PENJUALAN_BUBUK', csv);
    expect(res.ok).toBe(false);
    expect(res.rows).toHaveLength(1);
    expect(res.errors[0]).toContain('Baris 3');
  });
});
