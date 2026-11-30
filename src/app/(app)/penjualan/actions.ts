'use server';

import { requireSession } from '@/lib/auth';
import { saleGbSchema, createSaleGb, powderSaleSchema, createPowderSale, voidSaleGb, voidPowderSale } from '@/lib/services/sales';
import { fail, runSave, zodMessage } from '@/lib/actionResult';

const PATH = '/penjualan';

/** simpan penjualan green bean ke PT. */
export async function createSaleGbAction(formData: FormData): Promise<void> {
  await requireSession();
  const parsed = saleGbSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail(PATH, zodMessage(parsed.error));
  const data = parsed.data;
  await runSave(PATH, () => createSaleGb(data), 'Penjualan green bean tersimpan.');
}

/** simpan penjualan Kopi Ndeso (kanal toko/WhatsApp/ekspedisi). */
export async function createPowderSaleAction(formData: FormData): Promise<void> {
  await requireSession();
  const parsed = powderSaleSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail(PATH, zodMessage(parsed.error));
  const data = parsed.data;
  await runSave(PATH, () => createPowderSale(data), 'Penjualan Kopi Ndeso tersimpan.');
}

export async function voidSaleGbAction(formData: FormData): Promise<void> {
  const user = await requireSession();
  const id = String(formData.get('id') ?? '');
  const reason = String(formData.get('reason') ?? '');
  await runSave(PATH, () => voidSaleGb(id, user.id, reason), 'Penjualan green bean dibatalkan.');
}

export async function voidPowderSaleAction(formData: FormData): Promise<void> {
  const user = await requireSession();
  const id = String(formData.get('id') ?? '');
  const reason = String(formData.get('reason') ?? '');
  await runSave(PATH, () => voidPowderSale(id, user.id, reason), 'Penjualan Kopi Ndeso dibatalkan.');
}
