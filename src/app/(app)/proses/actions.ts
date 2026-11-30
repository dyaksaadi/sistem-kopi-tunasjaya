'use server';

import { requireSession } from '@/lib/auth';
import { processSchema, createProcess, voidProcess } from '@/lib/services/processes';
import { fail, runSave, zodMessage } from '@/lib/actionResult';

const PATH = '/proses';

/** simpan transaksi Proses — susut & harga pokok baru dihitung di server. */
export async function createProcessAction(formData: FormData): Promise<void> {
  await requireSession();
  const parsed = processSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail(PATH, zodMessage(parsed.error));
  const data = parsed.data;
  await runSave(PATH, () => createProcess(data), 'Transaksi proses tersimpan.');
}

export async function voidProcessAction(formData: FormData): Promise<void> {
  const user = await requireSession();
  const id = String(formData.get('id') ?? '');
  const reason = String(formData.get('reason') ?? '');
  await runSave(PATH, () => voidProcess(id, user.id, reason), 'Transaksi proses dibatalkan.');
}
