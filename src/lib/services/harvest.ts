// FR-1.5: Musim panen — realisasi (kg dibeli dari petani) vs target.
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { parseDateInput, toNum, wibDateKey } from '@/lib/format';
import { harvestProgress, realizedKgInWindow, type HarvestProgress } from '@/lib/inventory/harvest';

export const harvestSchema = z
  .object({
    seasonName: z
      .string()
      .min(1, 'Nama musim panen wajib diisi')
      .max(100, 'Nama maksimal 100 karakter'),
    targetKg: z.coerce.number({ message: 'Target kg wajib diisi angka' }).positive('Target kg harus lebih dari 0'),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal mulai wajib diisi'),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal selesai wajib diisi')
  })
  .superRefine((value, ctx) => {
    if (value.endDate < value.startDate) {
      ctx.addIssue({ code: 'custom', message: 'Tanggal selesai tidak boleh sebelum tanggal mulai' });
    }
  });

export type HarvestInput = z.infer<typeof harvestSchema>;

export interface HarvestView {
  id: string;
  seasonName: string;
  targetKg: number;
  startDate: Date;
  endDate: Date;
  realizedKg: number;
  progress: HarvestProgress;
}

export async function listHarvest(): Promise<HarvestView[]> {
  const [targets, purchaseRows] = await Promise.all([
    prisma.harvestTarget.findMany({ orderBy: { startDate: 'desc' } }),
    prisma.purchaseTransaction.findMany({ where: { voidedAt: null }, select: { date: true, quantityKg: true } })
  ]);
  const purchases = purchaseRows.map((p) => ({ date: p.date, quantityKg: toNum(p.quantityKg) }));

  return targets.map((t) => {
    const startKey = wibDateKey(t.startDate);
    const endKey = wibDateKey(t.endDate);
    const realized = realizedKgInWindow(purchases, startKey, endKey);
    const targetKg = toNum(t.targetKg);
    return {
      id: t.id,
      seasonName: t.seasonName,
      targetKg,
      startDate: t.startDate,
      endDate: t.endDate,
      realizedKg: realized,
      progress: harvestProgress(realized, targetKg)
    };
  });
}

export async function createHarvest(input: HarvestInput): Promise<void> {
  await prisma.harvestTarget.create({
    data: {
      seasonName: input.seasonName.trim(),
      targetKg: input.targetKg,
      startDate: parseDateInput(input.startDate),
      endDate: parseDateInput(input.endDate)
    }
  });
}
