// FR-1.2: Produksi Kopi Ndeso, saldo Grade A/B, dan stok bahan kemasan.
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { parseDateInput, toNum } from '@/lib/format';
import { POWDER_LABEL, powderBalances, stageBalances } from '@/lib/inventory/ledger';
import { greenBeanNeeded } from '@/lib/inventory/powder';
import { getMovementSource, getPackaging, getSettings, getMovementSourceExcluding, assertNoNegativeStock } from './movements';

export const productionSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal wajib diisi'),
  grade: z.enum(['GRADE_A', 'GRADE_B'], { message: 'Grade harus GRADE_A atau GRADE_B' }),
  outputKg: z.coerce.number({ message: 'kg hasil wajib diisi angka' }).positive('kg hasil harus lebih dari 0'),
  greenBeanUsedKg: z.coerce
    .number({ message: 'Green bean wajib diisi angka' })
    .min(0, 'Green bean tidak boleh negatif'),
  packagingId: z.string().min(1, 'Kemasan wajib dipilih'),
  packagingUsedPcs: z.coerce
    .number({ message: 'pcs kemasan wajib diisi angka' })
    .positive('pcs kemasan harus lebih dari 0')
});

export type ProductionInput = z.infer<typeof productionSchema>;

export interface ProductionView {
  id: string;
  date: Date;
  grade: string;
  outputKg: number;
  greenBeanUsedKg: number;
  packagingUsedPcs: number;
  packagingName: string | null;
  voidedAt: Date | null;
  voidReason: string | null;
}

export interface PackagingStockView {
  id: string;
  name: string;
  quantity: number;
}

export async function listProductions(): Promise<ProductionView[]> {
  const rows = await prisma.powderProduction.findMany({
    include: { packaging: true },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }]
  });
  return rows.map((r) => ({
    id: r.id,
    date: r.date,
    grade: r.grade,
    outputKg: toNum(r.outputKg),
    greenBeanUsedKg: toNum(r.greenBeanUsedKg),
    packagingUsedPcs: toNum(r.packagingUsedPcs),
    packagingName: r.packaging?.name ?? null,
    voidedAt: r.voidedAt,
    voidReason: r.voidReason
  }));
}

export async function listPackagingStock(): Promise<PackagingStockView[]> {
  const rows = await prisma.packagingStock.findMany({ orderBy: { name: 'asc' } });
  return rows.map((r) => ({ id: r.id, name: r.name, quantity: toNum(r.quantity) }));
}

/**
 * Simpan produksi bubuk: green bean keluar + kemasan terpakai berkurang.
 * Bila kg green bean dikosongkan, dihitung otomatis dari rasio konversi (Pengaturan).
 */
export async function createProduction(input: ProductionInput): Promise<void> {
  const settings = await getSettings();
  const ratio = Number(settings.bean_to_powder_ratio) > 0 ? Number(settings.bean_to_powder_ratio) : 0.85;

  const greenBeanUsed =
    input.greenBeanUsedKg > 0 ? input.greenBeanUsedKg : greenBeanNeeded(input.outputKg, ratio);

  const src = await getMovementSource();
  const greenBean = stageBalances(src).find((b) => b.stage === 'GREEN_BEAN');
  const availableGb = greenBean ? greenBean.qtyKg : 0;
  if (availableGb < greenBeanUsed) {
    throw new Error(
      `Stok green bean tidak mencukupi (tersedia ${availableGb} kg, dibutuhkan ${greenBeanUsed} kg).`
    );
  }

  const packaging = await prisma.packagingStock.findUnique({ where: { id: input.packagingId } });
  if (!packaging) throw new Error('Kemasan tidak ditemukan.');
  const availablePack = toNum(packaging.quantity);
  if (availablePack < input.packagingUsedPcs) {
    throw new Error(
      `Stok kemasan ${packaging.name} tidak mencukupi (tersedia ${availablePack} pcs, dibutuhkan ${input.packagingUsedPcs} pcs).`
    );
  }

  await prisma.$transaction([
    prisma.powderProduction.create({
      data: {
        date: parseDateInput(input.date),
        grade: input.grade,
        outputKg: input.outputKg,
        greenBeanUsedKg: greenBeanUsed,
        packagingUsedPcs: input.packagingUsedPcs,
        packagingId: packaging.id
      }
    }),
    prisma.packagingStock.update({
      where: { id: packaging.id },
      data: { quantity: { decrement: input.packagingUsedPcs } }
    })
  ]);
}

/** Saldo Kopi Ndeso per grade + stok kemasan (FR-1.2). */
export async function getPowderStock(): Promise<{
  balances: Record<'GRADE_A' | 'GRADE_B', number>;
  packaging: PackagingStockView[];
}> {
  const [src, packaging] = await Promise.all([getMovementSource(), listPackagingStock()]);
  return { balances: powderBalances(src), packaging };
}

export async function voidProduction(id: string, userId: string, reason: string): Promise<void> {
  if (!reason.trim()) throw new Error('Alasan pembatalan wajib diisi.');
  const tx = await prisma.powderProduction.findUnique({ where: { id }, include: { packaging: true } });
  if (!tx) throw new Error('Transaksi tidak ditemukan.');
  if (tx.voidedAt) throw new Error('Transaksi sudah dibatalkan.');

  const src = await getMovementSourceExcluding('production', id);
  assertNoNegativeStock(src);

  await prisma.$transaction(async (prismaTx) => {
    await prismaTx.powderProduction.update({
      where: { id },
      data: { voidedAt: new Date(), voidedBy: userId, voidReason: reason.trim() }
    });
    if (tx.packagingId) {
      await prismaTx.packagingStock.update({
        where: { id: tx.packagingId },
        data: { quantity: { increment: toNum(tx.packagingUsedPcs) } }
      });
    }
  });
}

export { POWDER_LABEL };
