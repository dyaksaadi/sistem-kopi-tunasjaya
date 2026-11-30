// FR-2.1: Harga acuan Robusta (input manual + CSV), upsert per tanggal, konversi ke Rp/kg.
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { parseDateInput, toNum, wibDateKey } from '@/lib/format';
import { convertPriceToRpPerKg, type PriceUnit } from '@/lib/forecast/conversion';

export const priceUnitSchema = z.enum(['RP_KG', 'USD_TON']);

export const priceSchema = z
  .object({
    date: z.string().min(1, 'Tanggal wajib diisi'),
    priceOriginal: z.coerce.number({ message: 'Harga wajib diisi angka' }).positive('Harga harus lebih dari 0'),
    unitOriginal: priceUnitSchema
  })
  .superRefine((v, ctx) => {
    if (!parseDateFlexible(v.date)) {
      ctx.addIssue({ code: 'custom', message: 'Format tanggal harus YYYY-MM-DD atau DD/MM/YYYY' });
    }
    // tolak tanggal masa depan
    const d = parseDateFlexible(v.date);
    if (d) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (d > today) {
        ctx.addIssue({ code: 'custom', message: 'Tanggal tidak boleh di masa depan' });
      }
    }
  });

export type PriceInput = z.infer<typeof priceSchema>;

export interface PriceView {
  id: string;
  date: Date;
  pricePerKg: number; // Rp/kg (terkonversi)
  priceOriginal: number;
  unitOriginal: PriceUnit;
  source: string;
  isDummy: boolean;
}

/** Parse tanggal fleksibel: YYYY-MM-DD atau DD/MM/YYYY. Mengembalikan Date (UTC tengah malam) atau null. */
export function parseDateFlexible(value: string): Date | null {
  const v = value.trim();
  let m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) {
    const d = new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00.000Z`);
    return isNaN(d.getTime()) ? null : d;
  }
  m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) {
    const day = m[1].padStart(2, '0');
    const month = m[2].padStart(2, '0');
    const year = m[3];
    const d = new Date(`${year}-${month}-${day}T00:00:00.000Z`);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}

/** Parse angka desimal yang menerima titik atau koma. Mengembalikan null jika ambigu/tidak valid. */
export function parseDecimalFlexible(value: string): number | null {
  const v = value.trim();
  if (v === '') return null;
  const hasDot = v.includes('.');
  const hasComma = v.includes(',');
  if (hasDot && hasComma) {
    // ambigu: tolak, jangan menebak
    return null;
  }
  const normalized = v.replace(',', '.');
  const n = Number(normalized);
  if (!Number.isFinite(n)) return null;
  return n;
}

export async function listPrices(): Promise<PriceView[]> {
  const rows = await prisma.referencePrice.findMany({ orderBy: { date: 'asc' } });
  return rows.map((r) => ({
    id: r.id,
    date: r.date,
    pricePerKg: toNum(r.price),
    priceOriginal: toNum(r.priceOriginal),
    unitOriginal: r.unitOriginal as PriceUnit,
    source: r.source,
    isDummy: r.isDummy
  }));
}

export async function upsertPrice(input: PriceInput, settings: { usdToIdrRate: number; tonToKgFactor: number }): Promise<void> {
  const date = parseDateFlexible(input.date);
  if (!date) throw new Error('Format tanggal tidak valid.');
  const conv = convertPriceToRpPerKg(input.priceOriginal, input.unitOriginal, settings.usdToIdrRate, settings.tonToKgFactor);
  if (conv.pricePerKg === null) {
    throw new Error(conv.reason ?? 'Konversi harga gagal.');
  }
  await prisma.referencePrice.upsert({
    where: { date },
    update: {
      price: conv.pricePerKg,
      priceOriginal: input.priceOriginal,
      unitOriginal: input.unitOriginal,
      source: 'MANUAL'
    },
    create: {
      date,
      price: conv.pricePerKg,
      priceOriginal: input.priceOriginal,
      unitOriginal: input.unitOriginal,
      source: 'MANUAL',
      isDummy: false
    }
  });
}

/** Import CSV rows (already parsed) into DB. Returns counts. */
export interface CsvImportResult {
  imported: number;
  rejected: Array<{ line: number; reason: string }>;
}

export async function importPriceCsv(
  text: string,
  settings: { usdToIdrRate: number; tonToKgFactor: number }
): Promise<CsvImportResult> {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '');
  if (lines.length === 0) throw new Error('File CSV kosong.');
  const header = lines[0].split(',').map((h) => h.trim().toLowerCase());
  if (header[0] !== 'date' || header[1] !== 'price') {
    throw new Error('Header harus "date,price".');
  }
  // optional third column: unit (RP_KG/USD_TON), default RP_KG
  const hasUnit = header.length >= 3 && header[2] === 'unit';

  const rejected: Array<{ line: number; reason: string }> = [];
  let imported = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim());
    const lineNo = i + 1;
    const dateStr = cols[0] ?? '';
    const priceStr = cols[1] ?? '';
    const unitStr = hasUnit ? (cols[2] ?? 'RP_KG') : 'RP_KG';

    const date = parseDateFlexible(dateStr);
    if (!date) {
      rejected.push({ line: lineNo, reason: 'Format tanggal tidak valid (YYYY-MM-DD atau DD/MM/YYYY).' });
      continue;
    }
    const priceOriginal = parseDecimalFlexible(priceStr);
    if (priceOriginal === null || priceOriginal <= 0) {
      rejected.push({ line: lineNo, reason: 'Harga tidak valid (harus > 0, format desimal titik/koma tidak ambigu).' });
      continue;
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (date > today) {
      rejected.push({ line: lineNo, reason: 'Tanggal tidak boleh di masa depan.' });
      continue;
    }
    const unit: PriceUnit = unitStr.toUpperCase() === 'USD_TON' ? 'USD_TON' : 'RP_KG';
    const conv = convertPriceToRpPerKg(priceOriginal, unit, settings.usdToIdrRate, settings.tonToKgFactor);
    if (conv.pricePerKg === null) {
      rejected.push({ line: lineNo, reason: conv.reason ?? 'Konversi gagal.' });
      continue;
    }

    await prisma.referencePrice.upsert({
      where: { date },
      update: { price: conv.pricePerKg, priceOriginal, unitOriginal: unit, source: 'CSV' },
      create: { date, price: conv.pricePerKg, priceOriginal, unitOriginal: unit, source: 'CSV', isDummy: false }
    });
    imported++;
  }

  return { imported, rejected };
}