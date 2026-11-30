// FR-1.4: Import/Export CSV semua transaksi — kompatibel Google Sheets.
// Murni (tanpa DB): parse & serialize dengan header jelas, UTF-8.
// Format tanggal: YYYY-MM-DD. Angka: titik sebagai pemisah desimal (mis. 15000 atau 15000.5).
import Papa from 'papaparse';
import { z } from 'zod';

export type CsvTransactionType = 'PEMBELIAN' | 'PROSES' | 'PENJUALAN_GB' | 'PRODUKSI_BUBUK' | 'PENJUALAN_BUBUK';

export const CSV_HEADERS: Record<CsvTransactionType, string[]> = {
  PEMBELIAN: ['date', 'supplier', 'stage', 'quantity_kg', 'price_per_kg', 'payment_method'],
  PROSES: ['date', 'from_stage', 'to_stage', 'input_kg', 'output_kg'],
  PENJUALAN_GB: ['date', 'customer', 'quantity_kg', 'price_per_kg', 'scale_shrinkage_kg', 'notes'],
  PRODUKSI_BUBUK: ['date', 'grade', 'output_kg', 'green_bean_used_kg', 'packaging_used_pcs', 'packaging_name'],
  PENJUALAN_BUBUK: ['date', 'grade', 'quantity_kg', 'channel', 'customer_name', 'selling_price']
};

export const CSV_TEMPLATE_NAME: Record<CsvTransactionType, string> = {
  PEMBELIAN: 'template-pembelian.csv',
  PROSES: 'template-proses.csv',
  PENJUALAN_GB: 'template-penjualan-green-bean.csv',
  PRODUKSI_BUBUK: 'template-produksi-bubuk.csv',
  PENJUALAN_BUBUK: 'template-penjualan-bubuk.csv'
};

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal harus format YYYY-MM-DD');
const kgSchema = z.coerce.number().nonnegative('Nilai tidak boleh negatif');
const rpSchema = z.coerce.number().nonnegative('Nilai tidak boleh negatif');

const pembelianSchema = z.object({
  date: dateSchema,
  supplier: z.string().min(1, 'Petani/pemasok wajib diisi'),
  stage: z.enum(['WET', 'DRYING', 'GREEN_BEAN'], { message: 'Tahap harus WET, DRYING, atau GREEN_BEAN' }),
  quantity_kg: kgSchema,
  price_per_kg: rpSchema,
  payment_method: z.enum(['TRANSFER', 'TUNAI'], { message: 'Metode bayar harus TRANSFER atau TUNAI' })
});

const prosesSchema = z.object({
  date: dateSchema,
  from_stage: z.enum(['WET', 'DRYING'], { message: 'Tahap asal harus WET atau DRYING' }),
  to_stage: z.enum(['DRYING', 'GREEN_BEAN'], { message: 'Tahap tujuan harus DRYING atau GREEN_BEAN' }),
  input_kg: kgSchema,
  output_kg: kgSchema
});

const penjualanGbSchema = z.object({
  date: dateSchema,
  customer: z.string().min(1, 'Nama PT wajib diisi'),
  quantity_kg: kgSchema,
  price_per_kg: rpSchema,
  scale_shrinkage_kg: kgSchema,
  notes: z.string()
});

const produksiSchema = z.object({
  date: dateSchema,
  grade: z.enum(['GRADE_A', 'GRADE_B'], { message: 'Grade harus GRADE_A atau GRADE_B' }),
  output_kg: kgSchema,
  green_bean_used_kg: kgSchema,
  packaging_used_pcs: kgSchema,
  packaging_name: z.string() // boleh kosong (produksi tanpa tautan kemasan)
});

const penjualanBubukSchema = z.object({
  date: dateSchema,
  grade: z.enum(['GRADE_A', 'GRADE_B'], { message: 'Grade harus GRADE_A atau GRADE_B' }),
  quantity_kg: kgSchema,
  channel: z.enum(['TOKO', 'WHATSAPP', 'EKSPEDISI'], { message: 'Kanal harus TOKO, WHATSAPP, atau EKSPEDISI' }),
  customer_name: z.string(),
  selling_price: rpSchema
});

type Row = Record<string, string>;
/** Baris CSV hasil parse (semua nilai berupa string). */
export type CsvRow = Record<string, string>;

const SCHEMAS: Record<CsvTransactionType, z.ZodType<Row>> = {
  // zod enum menghasilkan nilai mentah; kita pakai superRefine ringan agar tipe tetap Record<string,string>
  PEMBELIAN: pembelianSchema as unknown as z.ZodType<Row>,
  PROSES: prosesSchema as unknown as z.ZodType<Row>,
  PENJUALAN_GB: penjualanGbSchema as unknown as z.ZodType<Row>,
  PRODUKSI_BUBUK: produksiSchema as unknown as z.ZodType<Row>,
  PENJUALAN_BUBUK: penjualanBubukSchema as unknown as z.ZodType<Row>
};

export interface CsvParseResult {
  ok: boolean;
  rows: Row[];
  errors: string[]; // pesan per baris (nomor baris data mulai dari 2 = setelah header)
}

/** Parse CSV (UTF-8, header wajib sesuai tipe transaksi) menjadi baris tervalidasi. */
export function parseCsv(type: CsvTransactionType, text: string): CsvParseResult {
  const expected = CSV_HEADERS[type];
  const parsed = Papa.parse<Row>(text.replace(/^\uFEFF/, ''), {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim().toLowerCase()
  });

  const errors: string[] = [];
  const fields = (parsed.meta.fields ?? []).map((f) => f.toLowerCase());
  for (const h of expected) {
    if (!fields.includes(h)) {
      return { ok: false, rows: [], errors: [`Kolom "${h}" tidak ditemukan. Header harus: ${expected.join(', ')}`] };
    }
  }

  const schema = SCHEMAS[type];
  const rows: Row[] = [];
  parsed.data.forEach((raw, i) => {
    const line = i + 2; // 1 = header
    const normalized: Row = {};
    for (const h of expected) normalized[h] = String(raw[h] ?? '').trim();

    // Baris kosong total diabaikan tanpa error
    if (Object.values(normalized).every((v) => v === '')) return;

    const result = schema.safeParse(normalized);
    if (!result.success) {
      errors.push(`Baris ${line}: ${result.error.issues.map((x) => x.message).join('; ')}`);
      return;
    }
    if (type === 'PROSES' && Number(normalized.output_kg) > Number(normalized.input_kg)) {
      errors.push(`Baris ${line}: kg keluar tidak boleh melebihi kg masuk`);
      return;
    }
    rows.push(normalized);
  });

  if (parsed.errors.length > 0) {
    errors.push(...parsed.errors.map((e) => `Baris ${e.row != null ? e.row + 1 : '?'}: ${e.message}`));
  }

  return { ok: errors.length === 0, rows, errors };
}

/** Serialize baris menjadi CSV UTF-8 dengan header resmi (kompatibel Google Sheets). */
export function serializeCsv(type: CsvTransactionType, rows: Row[]): string {
  return '\uFEFF' + Papa.unparse(rows, { header: true, columns: CSV_HEADERS[type] });
}

/** Template unduhan: header + 1 baris contoh. */
export function csvTemplate(type: CsvTransactionType): string {
  const sample: Row = SAMPLE_ROWS[type];
  return serializeCsv(type, [sample]);
}

const SAMPLE_ROWS: Record<CsvTransactionType, Row> = {
  PEMBELIAN: {
    date: '2026-11-01',
    supplier: 'Pak Slamet',
    stage: 'WET',
    quantity_kg: '150',
    price_per_kg: '15000',
    payment_method: 'TUNAI'
  },
  PROSES: {
    date: '2026-11-02',
    from_stage: 'WET',
    to_stage: 'DRYING',
    input_kg: '150',
    output_kg: '60'
  },
  PENJUALAN_GB: {
    date: '2026-11-03',
    customer: 'PT Kapal Api Surabaya',
    quantity_kg: '60',
    price_per_kg: '49000',
    scale_shrinkage_kg: '12',
    notes: 'Potongan timbangan 12 kg di PT'
  },
  PRODUKSI_BUBUK: {
    date: '2026-11-04',
    grade: 'GRADE_A',
    output_kg: '7',
    green_bean_used_kg: '8.2',
    packaging_used_pcs: '28',
    packaging_name: 'Pouch Aluminium Foil 250g'
  },
  PENJUALAN_BUBUK: {
    date: '2026-11-05',
    grade: 'GRADE_A',
    quantity_kg: '5',
    channel: 'TOKO',
    customer_name: '-',
    selling_price: '60000'
  }
};
