'use server';

import { requireSession } from '@/lib/auth';
import { importCsv } from '@/lib/services/importExport';
import { exceptionMessage, fail, succeed } from '@/lib/actionResult';
import { CSV_TEMPLATE_NAME, type CsvTransactionType } from '@/lib/services/csv';

const PATH = '/import-export';

/** FR-1.4: import CSV (UTF-8, header jelas) — divalidasi baris per baris di server. */
export async function importCsvAction(formData: FormData): Promise<void> {
  await requireSession();
  const type = String(formData.get('type') ?? '') as CsvTransactionType;
  if (!(type in CSV_TEMPLATE_NAME)) {
    fail(PATH, 'Tipe transaksi tidak dikenal.');
  }

  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) {
    fail(PATH, 'Pilih file CSV terlebih dahulu.');
  }

  let text = '';
  let failure: unknown = null;
  try {
    text = await file.text();
  } catch (error) {
    failure = error;
  }
  if (failure) fail(PATH, exceptionMessage(failure, 'Gagal membaca file: '));

  let result: { imported: number; errors: string[] } | null = null;
  let importError: unknown = null;
  try {
    result = await importCsv(type, text);
  } catch (error) {
    importError = error;
  }

  if (importError) fail(PATH, exceptionMessage(importError));
  if (result && result.errors.length > 0) {
    fail(PATH, `Impor dibatalkan — ${result.errors.length} baris tidak valid. ${result.errors.slice(0, 5).join(' | ')}`);
  }
  succeed(PATH, `Berhasil mengimpor ${result?.imported ?? 0} baris.`);
}
