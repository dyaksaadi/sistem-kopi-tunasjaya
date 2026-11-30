// FR-1.1: Transaksi Proses perpindahan tahap — susut kg & % otomatis,
// harga pokok baru per kg (susut menaikkan harga pokok).
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { parseDateInput, toNum } from '@/lib/format';
import { calculateProcessShrinkage } from '@/lib/inventory/weightedAverage';
import { STAGE_LABEL } from '@/lib/inventory/ledger';
import { getStageBalances } from './purchases';
import { getMovementSourceExcluding, assertNoNegativeStock } from './movements';

export { getStageBalances };

export const processSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal wajib diisi'),
    fromStage: z.enum(['WET', 'DRYING'], { message: 'Tahap asal harus WET atau DRYING' }),
    toStage: z.enum(['DRYING', 'GREEN_BEAN'], { message: 'Tahap tujuan harus DRYING atau GREEN_BEAN' }),
    inputKg: z.coerce.number({ message: 'kg masuk wajib diisi angka' }).positive('kg masuk harus lebih dari 0'),
    outputKg: z.coerce.number({ message: 'kg keluar wajib diisi angka' }).positive('kg keluar harus lebih dari 0')
  })
  .superRefine((value, ctx) => {
    const valid =
      (value.fromStage === 'WET' && value.toStage === 'DRYING') ||
      (value.fromStage === 'DRYING' && value.toStage === 'GREEN_BEAN');
    if (!valid) {
      ctx.addIssue({
        code: 'custom',
        message: 'Perpindahan tahap hanya WET → DRYING atau DRYING → GREEN_BEAN'
      });
    }
    if (value.outputKg > value.inputKg) {
      ctx.addIssue({ code: 'custom', message: 'kg keluar tidak boleh melebihi kg masuk' });
    }
  });

export type ProcessInput = z.infer<typeof processSchema>;

export interface ProcessView {
  id: string;
  date: Date;
  fromStage: string;
  toStage: string;
  inputKg: number;
  outputKg: number;
  shrinkageKg: number;
  shrinkagePct: number;
  costPerKg: number;
  voidedAt: Date | null;
  voidReason: string | null;
}

export async function listProcesses(): Promise<ProcessView[]> {
  const rows = await prisma.processTransaction.findMany({ orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] });
  return rows.map((r) => ({
    id: r.id,
    date: r.date,
    fromStage: r.fromStage,
    toStage: r.toStage,
    inputKg: toNum(r.inputKg),
    outputKg: toNum(r.outputKg),
    shrinkageKg: toNum(r.shrinkageKg),
    shrinkagePct: toNum(r.shrinkagePct),
    costPerKg: toNum(r.costPerKg),
    voidedAt: r.voidedAt,
    voidReason: r.voidReason
  }));
}

/**
 * Simpan proses: susut & harga pokok baru dihitung otomatis di server
 * memakai harga beli rata-rata tertimbang tahap asal.
 */
export async function voidProcess(id: string, userId: string, reason: string): Promise<void> {
  if (!reason.trim()) throw new Error('Alasan pembatalan wajib diisi.');
  const tx = await prisma.processTransaction.findUnique({ where: { id } });
  if (!tx) throw new Error('Transaksi tidak ditemukan.');
  if (tx.voidedAt) throw new Error('Transaksi sudah dibatalkan.');
  const src = await getMovementSourceExcluding('process', id);
  assertNoNegativeStock(src);
  await prisma.processTransaction.update({
    where: { id },
    data: { voidedAt: new Date(), voidedBy: userId, voidReason: reason.trim() }
  });
}

export async function createProcess(input: ProcessInput): Promise<void> {
  const balances = await getStageBalances();
  const from = balances.find((b) => b.stage === input.fromStage);
  if (!from || from.qtyKg < input.inputKg) {
    const available = from ? from.qtyKg : 0;
    throw new Error(
      `Stok ${STAGE_LABEL[input.fromStage]} tidak mencukupi (tersedia ${available} kg, dibutuhkan ${input.inputKg} kg).`
    );
  }

  const { shrinkageKg, shrinkagePct, newCostPerKg } = calculateProcessShrinkage(
    input.inputKg,
    input.outputKg,
    from.avgCostPerKg
  );

  await prisma.processTransaction.create({
    data: {
      date: parseDateInput(input.date),
      fromStage: input.fromStage,
      toStage: input.toStage,
      inputKg: input.inputKg,
      outputKg: input.outputKg,
      shrinkageKg,
      shrinkagePct,
      costPerKg: newCostPerKg
    }
  });
}
