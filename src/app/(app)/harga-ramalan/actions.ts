'use server';

import { requireSession } from '@/lib/auth';
import { priceSchema, upsertPrice, importPriceCsv } from '@/lib/services/prices';
import { getSettings } from '@/lib/services/movements';
import { fail, runSave, zodMessage } from '@/lib/actionResult';

const PATH = '/harga-ramalan';

export async function upsertPriceAction(formData: FormData): Promise<void> {
  await requireSession();
  const parsed = priceSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail(PATH, zodMessage(parsed.error));
  const data = parsed.data;
  const settings = await getSettings();
  const usdToIdrRate = Number(settings.usd_to_idr_rate);
  const tonToKgFactor = Number(settings.ton_to_kg_factor) > 0 ? Number(settings.ton_to_kg_factor) : 1000;
  await runSave(
    PATH,
    () => upsertPrice(data, { usdToIdrRate, tonToKgFactor }),
    'Harga acuan tersimpan.'
  );
}

export async function importPriceCsvAction(formData: FormData): Promise<void> {
  await requireSession();
  const file = formData.get('file');
  if (!(file instanceof File) || file.size === 0) fail(PATH, 'Pilih file CSV terlebih dahulu.');
  const text = await file.text();
  const settings = await getSettings();
  const usdToIdrRate = Number(settings.usd_to_idr_rate);
  const tonToKgFactor = Number(settings.ton_to_kg_factor) > 0 ? Number(settings.ton_to_kg_factor) : 1000;
  const result = await importPriceCsv(text, { usdToIdrRate, tonToKgFactor });
  if (result.rejected.length > 0) {
    const sample = result.rejected.slice(0, 5).map((r) => `baris ${r.line}: ${r.reason}`).join(' | ');
    fail(PATH, `Impor selesai sebagian: ${result.imported} baris tersimpan, ${result.rejected.length} baris ditolak. ${sample}`);
  }
  await (async () => {})();
  // redirect with success
  const { succeed } = await import('@/lib/actionResult');
  succeed(PATH, `Berhasil mengimpor ${result.imported} baris harga.`);
}

export async function upsertWeatherAction(formData: FormData): Promise<void> {
  await requireSession();
  const { weatherSchema, upsertWeather } = await import('@/lib/services/weather');
  const parsed = weatherSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail(PATH, zodMessage(parsed.error));
  await runSave(PATH, () => upsertWeather(parsed.data), 'Catatan cuaca tersimpan.');
}