// FR-1.1: Penjualan green bean ke PT. FR-1.2: Penjualan Kopi Ndeso (kanal toko/WA/ekspedisi).
// FR-1.4: tombol wa.me dengan pesan template (tanpa WhatsApp API).
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { parseDateInput, toNum } from '@/lib/format';
import { POWDER_LABEL } from '@/lib/inventory/ledger';
import { getMovementSource, getMovementSourceExcluding, assertNoNegativeStock } from './movements';
import { powderBalances, stageBalances } from '@/lib/inventory/ledger';

export const saleGbSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal wajib diisi'),
  customerId: z.string().min(1, 'PT wajib dipilih'),
  quantityKg: z.coerce.number({ message: 'kg wajib diisi angka' }).positive('kg harus lebih dari 0'),
  sellingPricePerKg: z.coerce
    .number({ message: 'Harga jual wajib diisi angka' })
    .positive('Harga jual/kg harus lebih dari 0'),
  scaleShrinkageKg: z.coerce
    .number({ message: 'Potongan timbangan wajib diisi angka' })
    .min(0, 'Potongan timbangan tidak boleh negatif'),
  notes: z.string().max(500, 'Catatan maksimal 500 karakter')
});

export type SaleGbInput = z.infer<typeof saleGbSchema>;

export const powderSaleSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal wajib diisi'),
  grade: z.enum(['GRADE_A', 'GRADE_B'], { message: 'Grade harus GRADE_A atau GRADE_B' }),
  quantityKg: z.coerce.number({ message: 'kg wajib diisi angka' }).positive('kg harus lebih dari 0'),
  channel: z.enum(['TOKO', 'WHATSAPP', 'EKSPEDISI'], {
    message: 'Kanal harus TOKO, WHATSAPP, atau EKSPEDISI'
  }),
  customerName: z.string().max(200, 'Nama pelanggan maksimal 200 karakter'),
  sellingPrice: z.coerce
    .number({ message: 'Harga jual wajib diisi angka' })
    .positive('Harga jual harus lebih dari 0')
});

export type PowderSaleInput = z.infer<typeof powderSaleSchema>;

export interface CustomerView {
  id: string;
  name: string;
  contact: string;
}

export interface SaleGbView {
  id: string;
  date: Date;
  customerName: string;
  quantityKg: number;
  sellingPricePerKg: number;
  scaleShrinkageKg: number;
  notes: string | null;
  voidedAt: Date | null;
  voidReason: string | null;
}

export interface PowderSaleView {
  id: string;
  date: Date;
  grade: string;
  quantityKg: number;
  channel: string;
  customerName: string | null;
  sellingPrice: number;
  voidedAt: Date | null;
  voidReason: string | null;
}

export async function listCustomers(): Promise<CustomerView[]> {
  const rows = await prisma.customerPT.findMany({ orderBy: { name: 'asc' } });
  return rows.map((r) => ({ id: r.id, name: r.name, contact: r.contact }));
}

export async function listSalesGb(): Promise<SaleGbView[]> {
  const rows = await prisma.salesTransaction.findMany({
    include: { customer: true },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }]
  });
  return rows.map((r) => ({
    id: r.id,
    date: r.date,
    customerName: r.customer.name,
    quantityKg: toNum(r.quantityKg),
    sellingPricePerKg: toNum(r.sellingPricePerKg),
    scaleShrinkageKg: toNum(r.scaleShrinkageKg),
    notes: r.notes,
    voidedAt: r.voidedAt,
    voidReason: r.voidReason
  }));
}

export async function createSaleGb(input: SaleGbInput): Promise<void> {
  const balances = await stageBalances(await getMovementSource());
  const greenBean = balances.find((b) => b.stage === 'GREEN_BEAN');
  const available = greenBean ? greenBean.qtyKg : 0;
  if (available < input.quantityKg) {
    throw new Error(
      `Stok green bean tidak mencukupi (tersedia ${available} kg, dibutuhkan ${input.quantityKg} kg).`
    );
  }
  await prisma.salesTransaction.create({
    data: {
      date: parseDateInput(input.date),
      customerId: input.customerId,
      quantityKg: input.quantityKg,
      sellingPricePerKg: input.sellingPricePerKg,
      scaleShrinkageKg: input.scaleShrinkageKg,
      notes: input.notes.trim() === '' ? null : input.notes.trim()
    }
  });
}

export async function listPowderSales(): Promise<PowderSaleView[]> {
  const rows = await prisma.powderSales.findMany({ orderBy: [{ date: 'desc' }, { createdAt: 'desc' }] });
  return rows.map((r) => ({
    id: r.id,
    date: r.date,
    grade: r.grade,
    quantityKg: toNum(r.quantityKg),
    channel: r.channel,
    customerName: r.customerName,
    sellingPrice: toNum(r.sellingPrice),
    voidedAt: r.voidedAt,
    voidReason: r.voidReason
  }));
}

export async function createPowderSale(input: PowderSaleInput): Promise<void> {
  const balances = powderBalances(await getMovementSource());
  const grade = input.grade;
  const available = balances[grade];
  if (available < input.quantityKg) {
    throw new Error(
      `Stok ${POWDER_LABEL[grade]} tidak mencukupi (tersedia ${available} kg, dibutuhkan ${input.quantityKg} kg).`
    );
  }
  await prisma.powderSales.create({
    data: {
      date: parseDateInput(input.date),
      grade,
      quantityKg: input.quantityKg,
      channel: input.channel,
      customerName: input.customerName.trim() === '' ? null : input.customerName.trim(),
      sellingPrice: input.sellingPrice
    }
  });
}

// ---- FR-1.4: buka WhatsApp tanpa API resmi ----

/** Pesan template pesanan Kopi Ndeso (dipakai tombol wa.me). */
export function waMessageTemplate(order: {
  grade: string;
  quantityKg: number;
  channel: string;
  customerName?: string | null;
}): string {
  const gradeLabel = POWDER_LABEL[order.grade as keyof typeof POWDER_LABEL] ?? order.grade;
  const lines = [
    'Halo, pesanan Kopi Ndeso dari UD. Tunas Jaya:',
    `- ${gradeLabel}: ${order.quantityKg} kg`,
    `- Kanal: ${order.channel}`
  ];
  if (order.customerName) lines.push(`- Pelanggan: ${order.customerName}`);
  lines.push('', 'Mohon konfirmasi ketersediaan dan ongkos kirim. Terima kasih.');
  return lines.join('\n');
}

/**
 * Tautan wa.me (FR-1.4): tanpa nomor tujuan agar pengguna memilih kontak sendiri —
 * aplikasi tidak memakai WhatsApp API.
 */
export async function voidSaleGb(id: string, userId: string, reason: string): Promise<void> {
  if (!reason.trim()) throw new Error('Alasan pembatalan wajib diisi.');
  const tx = await prisma.salesTransaction.findUnique({ where: { id } });
  if (!tx) throw new Error('Transaksi tidak ditemukan.');
  if (tx.voidedAt) throw new Error('Transaksi sudah dibatalkan.');
  const src = await getMovementSourceExcluding('sale_gb', id);
  assertNoNegativeStock(src);
  await prisma.salesTransaction.update({
    where: { id },
    data: { voidedAt: new Date(), voidedBy: userId, voidReason: reason.trim() }
  });
}

export async function voidPowderSale(id: string, userId: string, reason: string): Promise<void> {
  if (!reason.trim()) throw new Error('Alasan pembatalan wajib diisi.');
  const tx = await prisma.powderSales.findUnique({ where: { id } });
  if (!tx) throw new Error('Transaksi tidak ditemukan.');
  if (tx.voidedAt) throw new Error('Transaksi sudah dibatalkan.');
  const src = await getMovementSourceExcluding('powder_sale', id);
  assertNoNegativeStock(src);
  await prisma.powderSales.update({
    where: { id },
    data: { voidedAt: new Date(), voidedBy: userId, voidReason: reason.trim() }
  });
}

export function waMeLink(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
