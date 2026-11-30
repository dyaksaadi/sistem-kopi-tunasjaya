'use server';

import { requireSession } from '@/lib/auth';
import { purchaseSchema, createPurchase, voidPurchase } from '@/lib/services/purchases';
import { fail, runSave, zodMessage } from '@/lib/actionResult';

const PATH = '/pembelian';

/** simpan transaksi pembelian (divalidasi Zod di server). */
export async function createPurchaseAction(formData: FormData): Promise<void> {
  await requireSession();
  const parsed = purchaseSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail(PATH, zodMessage(parsed.error));
  const data = parsed.data;
  await runSave(PATH, () => createPurchase(data), 'Transaksi pembelian tersimpan.');
}

export async function voidPurchaseAction(formData: FormData): Promise<void> {
  const user = await requireSession();
  const id = String(formData.get('id') ?? '');
  const reason = String(formData.get('reason') ?? '');
  await runSave(PATH, () => voidPurchase(id, user.id, reason), 'Transaksi pembelian dibatalkan.');
}
