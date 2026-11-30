// FR-1.1: Transaksi Pembelian + saldo per tahap (harga beli rata-rata tertimbang).
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { parseDateInput, toNum } from '@/lib/format';
import { stageBalances, STAGE_LABEL, type StageBalance } from '@/lib/inventory/ledger';
import { getMovementSource, getMovementSourceExcluding, assertNoNegativeStock } from './movements';

export const purchaseSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal wajib diisi'),
  supplierId: z.string().min(1, 'Petani wajib dipilih'),
  stage: z.enum(['WET', 'DRYING', 'GREEN_BEAN'], { message: 'Tahap harus WET, DRYING, atau GREEN_BEAN' }),
  quantityKg: z.coerce.number({ message: 'kg wajib diisi angka' }).positive('kg harus lebih dari 0'),
  purchasePricePerKg: z.coerce
    .number({ message: 'Harga/kg wajib diisi angka' })
    .positive('Harga/kg harus lebih dari 0'),
  paymentMethod: z.enum(['TRANSFER', 'TUNAI'], { message: 'Metode bayar harus TRANSFER atau TUNAI' })
});

export type PurchaseInput = z.infer<typeof purchaseSchema>;

export interface SupplierView {
  id: string;
  name: string;
  region: string;
}

export interface PurchaseView {
  id: string;
  date: Date;
  supplierName: string;
  stage: string;
  quantityKg: number;
  purchasePricePerKg: number;
  total: number;
  paymentMethod: string;
  voidedAt: Date | null;
  voidReason: string | null;
}

export async function listSuppliers(): Promise<SupplierView[]> {
  const rows = await prisma.supplier.findMany({ orderBy: { name: 'asc' } });
  return rows.map((r) => ({ id: r.id, name: r.name, region: r.region }));
}

export async function listPurchases(): Promise<PurchaseView[]> {
  const rows = await prisma.purchaseTransaction.findMany({
    include: { supplier: true },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }]
  });
  return rows.map((r) => {
    const quantityKg = toNum(r.quantityKg);
    const price = toNum(r.purchasePricePerKg);
    return {
      id: r.id,
      date: r.date,
      supplierName: r.supplier.name,
      stage: r.stage,
      quantityKg,
      purchasePricePerKg: price,
      total: quantityKg * price,
      paymentMethod: r.paymentMethod,
      voidedAt: r.voidedAt,
      voidReason: r.voidReason
    };
  });
}

export async function createPurchase(input: PurchaseInput): Promise<void> {
  await prisma.purchaseTransaction.create({
    data: {
      date: parseDateInput(input.date),
      supplierId: input.supplierId,
      stage: input.stage,
      quantityKg: input.quantityKg,
      purchasePricePerKg: input.purchasePricePerKg,
      paymentMethod: input.paymentMethod
    }
  });
}

/** Saldo real-time per tahap + harga beli rata-rata tertimbang (FR-1.1). */
export async function getStageBalances(): Promise<StageBalance[]> {
  return stageBalances(await getMovementSource());
}

export { STAGE_LABEL };

export async function voidPurchase(id: string, userId: string, reason: string): Promise<void> {
  if (!reason.trim()) throw new Error('Alasan pembatalan wajib diisi.');
  const tx = await prisma.purchaseTransaction.findUnique({ where: { id } });
  if (!tx) throw new Error('Transaksi tidak ditemukan.');
  if (tx.voidedAt) throw new Error('Transaksi sudah dibatalkan.');
  const src = await getMovementSourceExcluding('purchase', id);
  assertNoNegativeStock(src);
  await prisma.purchaseTransaction.update({
    where: { id },
    data: { voidedAt: new Date(), voidedBy: userId, voidReason: reason.trim() }
  });
}
