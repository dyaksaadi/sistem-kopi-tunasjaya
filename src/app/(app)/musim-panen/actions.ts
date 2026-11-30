'use server';

import { requireSession } from '@/lib/auth';
import { harvestSchema, createHarvest } from '@/lib/services/harvest';
import { fail, runSave, zodMessage } from '@/lib/actionResult';

const PATH = '/musim-panen';

/** tambah tabel Musim Panen (nama, target kg, tanggal mulai/selesai). */
export async function createHarvestAction(formData: FormData): Promise<void> {
  await requireSession();
  const parsed = harvestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail(PATH, zodMessage(parsed.error));
  const data = parsed.data;
  await runSave(PATH, () => createHarvest(data), 'Musim panen tersimpan.');
}
