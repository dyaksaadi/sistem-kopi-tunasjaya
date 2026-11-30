'use server';

import { requireSession } from '@/lib/auth';
import { productionSchema, createProduction, voidProduction } from '@/lib/services/powder';
import { fail, runSave, zodMessage } from '@/lib/actionResult';

const PATH = '/stok-kopi-ndeso';

/** simpan produksi bubuk — green bean keluar & kemasan berkurang otomatis. */
export async function createProductionAction(formData: FormData): Promise<void> {
  await requireSession();
  const parsed = productionSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail(PATH, zodMessage(parsed.error));
  const data = parsed.data;
  await runSave(PATH, () => createProduction(data), 'Transaksi produksi tersimpan.');
}

export async function voidProductionAction(formData: FormData): Promise<void> {
  const user = await requireSession();
  const id = String(formData.get('id') ?? '');
  const reason = String(formData.get('reason') ?? '');
  await runSave(PATH, () => voidProduction(id, user.id, reason), 'Transaksi produksi dibatalkan.');
}
