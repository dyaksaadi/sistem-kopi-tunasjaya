// FR-1.4: Import & export CSV semua transaksi (kompatibel Google Sheets, UTF-8).
// Import memvalidasi tiap baris dan menyesuaikan saldo berjalan agar stok tetap konsisten.
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { parseDateInput, toNum, wibDateKey } from '@/lib/format';
import {
  CSV_HEADERS,
  CSV_TEMPLATE_NAME,
  parseCsv,
  serializeCsv,
  type CsvRow,
  type CsvTransactionType
} from './csv';
import { calculateProcessShrinkage, calculateWeightedAverageCost } from '@/lib/inventory/weightedAverage';
import { POWDER_ITEM_KEY, POWDER_LABEL, powderBalances, stageBalances, type StageBalance } from '@/lib/inventory/ledger';
import { getMovementSource, getPackaging } from './movements';

/** Error validasi per baris (nomor baris = data + 1 karena baris 1 adalah header). */
export class ImportError extends Error {
  constructor(rowNumber: number, message: string) {
    super(`Baris ${rowNumber}: ${message}`);
    this.name = 'ImportError';
  }
}

function readNum(value: string, label: string): number {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new Error(`${label} bukan angka yang valid`);
  return n;
}

function str(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}

async function findOrCreateSupplier(tx: Prisma.TransactionClient, name: string) {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('supplier wajib diisi');
  const existing = await tx.supplier.findFirst({
    where: { name: { equals: trimmed, mode: 'insensitive' } }
  });
  if (existing) return existing;
  return tx.supplier.create({ data: { name: trimmed, region: '-', contact: '-' } });
}

async function findOrCreateCustomer(tx: Prisma.TransactionClient, name: string) {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('customer wajib diisi');
  const existing = await tx.customerPT.findFirst({
    where: { name: { equals: trimmed, mode: 'insensitive' } }
  });
  if (existing) return existing;
  return tx.customerPT.create({ data: { name: trimmed, contact: '-' } });
}

// ---- Export: membaca database menjadi baris CSV ----

export async function exportRows(type: CsvTransactionType): Promise<CsvRow[]> {
  switch (type) {
    case 'PEMBELIAN': {
      const rows = await prisma.purchaseTransaction.findMany({
        include: { supplier: true },
        orderBy: [{ date: 'asc' }, { createdAt: 'asc' }]
      });
      return rows.map((r) => ({
        date: wibDateKey(r.date),
        supplier: r.supplier.name,
        stage: r.stage,
        quantity_kg: str(toNum(r.quantityKg)),
        price_per_kg: str(toNum(r.purchasePricePerKg)),
        payment_method: r.paymentMethod
      }));
    }
    case 'PROSES': {
      const rows = await prisma.processTransaction.findMany({
        orderBy: [{ date: 'asc' }, { createdAt: 'asc' }]
      });
      return rows.map((r) => ({
        date: wibDateKey(r.date),
        from_stage: r.fromStage,
        to_stage: r.toStage,
        input_kg: str(toNum(r.inputKg)),
        output_kg: str(toNum(r.outputKg))
      }));
    }
    case 'PENJUALAN_GB': {
      const rows = await prisma.salesTransaction.findMany({
        include: { customer: true },
        orderBy: [{ date: 'asc' }, { createdAt: 'asc' }]
      });
      return rows.map((r) => ({
        date: wibDateKey(r.date),
        customer: r.customer.name,
        quantity_kg: str(toNum(r.quantityKg)),
        price_per_kg: str(toNum(r.sellingPricePerKg)),
        scale_shrinkage_kg: str(toNum(r.scaleShrinkageKg)),
        notes: r.notes ?? ''
      }));
    }
    case 'PRODUKSI_BUBUK': {
      const rows = await prisma.powderProduction.findMany({
        include: { packaging: true },
        orderBy: [{ date: 'asc' }, { createdAt: 'asc' }]
      });
      return rows.map((r) => ({
        date: wibDateKey(r.date),
        grade: r.grade,
        output_kg: str(toNum(r.outputKg)),
        green_bean_used_kg: str(toNum(r.greenBeanUsedKg)),
        packaging_used_pcs: str(toNum(r.packagingUsedPcs)),
        packaging_name: r.packaging?.name ?? ''
      }));
    }
    case 'PENJUALAN_BUBUK': {
      const rows = await prisma.powderSales.findMany({
        orderBy: [{ date: 'asc' }, { createdAt: 'asc' }]
      });
      return rows.map((r) => ({
        date: wibDateKey(r.date),
        grade: r.grade,
        quantity_kg: str(toNum(r.quantityKg)),
        channel: r.channel,
        customer_name: r.customerName ?? '',
        selling_price: str(toNum(r.sellingPrice))
      }));
    }
  }
}

export async function exportCsv(
  type: CsvTransactionType
): Promise<{ filename: string; content: string }> {
  const rows = await exportRows(type);
  return {
    filename: `data-${type.toLowerCase()}.csv`,
    content: serializeCsv(type, rows)
  };
}

// ---- Import: baris CSV -> database, dengan validasi stok berjalan ----

export async function importCsv(
  type: CsvTransactionType,
  text: string
): Promise<{ imported: number; errors: string[] }> {
  const parsed = parseCsv(type, text);
  if (!parsed.ok) return { imported: 0, errors: parsed.errors };
  const { imported } = await importRows(type, parsed.rows);
  return { imported, errors: [] };
}

export async function importRows(type: CsvTransactionType, rawRows: CsvRow[]): Promise<{ imported: number }> {
  if (rawRows.length === 0) throw new Error('Tidak ada baris data untuk diimpor.');

  // Urutkan kronologis agar validasi stok berjalan benar; nomor baris asli tetap dilaporkan.
  const entries = rawRows
    .map((row, i) => ({ row, line: i + 2 }))
    .sort((a, b) => (a.row.date < b.row.date ? -1 : a.row.date > b.row.date ? 1 : a.line - b.line));

  const src = await getMovementSource();
  const stages: StageBalance[] = stageBalances(src).map((s) => ({ ...s }));
  const powder = powderBalances(src);
  const packaging = await getPackaging();
  const packagingQty = new Map(packaging.map((p) => [p.name, p.quantity]));

  const stageOf = (key: string): StageBalance => {
    const found = stages.find((s) => s.stage === key);
    if (!found) throw new Error(`Tahap ${key} tidak dikenal`);
    return found;
  };

  let imported = 0;

  await prisma.$transaction(async (tx) => {
    for (const { row, line } of entries) {
      try {
        switch (type) {
          case 'PEMBELIAN': {
            const stage = row.stage;
            if (!['WET', 'DRYING', 'GREEN_BEAN'].includes(stage)) {
              throw new Error('stage harus WET, DRYING, atau GREEN_BEAN');
            }
            if (!['TRANSFER', 'TUNAI'].includes(row.payment_method)) {
              throw new Error('payment_method harus TRANSFER atau TUNAI');
            }
            const qty = readNum(row.quantity_kg, 'quantity_kg');
            const price = readNum(row.price_per_kg, 'price_per_kg');
            if (qty <= 0) throw new Error('quantity_kg harus lebih dari 0');
            if (price <= 0) throw new Error('price_per_kg harus lebih dari 0');

            const supplier = await findOrCreateSupplier(tx, row.supplier);
            await tx.purchaseTransaction.create({
              data: {
                date: parseDateInput(row.date),
                supplierId: supplier.id,
                stage,
                quantityKg: qty,
                purchasePricePerKg: price,
                paymentMethod: row.payment_method
              }
            });
            const st = stageOf(stage);
            const merged = calculateWeightedAverageCost(st.qtyKg, st.avgCostPerKg, qty, price);
            st.qtyKg = merged.totalQuantityKg;
            st.avgCostPerKg = merged.averageCostPerKg;
            break;
          }

          case 'PROSES': {
            const { from_stage: from, to_stage: to } = row;
            if (!((from === 'WET' && to === 'DRYING') || (from === 'DRYING' && to === 'GREEN_BEAN'))) {
              throw new Error('perpindahan tahap hanya WET → DRYING atau DRYING → GREEN_BEAN');
            }
            const inputKg = readNum(row.input_kg, 'input_kg');
            const outputKg = readNum(row.output_kg, 'output_kg');
            if (inputKg <= 0 || outputKg <= 0) throw new Error('input_kg dan output_kg harus lebih dari 0');
            if (outputKg > inputKg) throw new Error('output_kg tidak boleh melebihi input_kg');

            const fromStage = stageOf(from);
            if (fromStage.qtyKg < inputKg) {
              throw new Error(`Stok ${from} tidak mencukupi (tersedia ${str(fromStage.qtyKg)} kg)`);
            }
            const { shrinkageKg, shrinkagePct, newCostPerKg } = calculateProcessShrinkage(
              inputKg,
              outputKg,
              fromStage.avgCostPerKg
            );
            await tx.processTransaction.create({
              data: {
                date: parseDateInput(row.date),
                fromStage: from,
                toStage: to,
                inputKg,
                outputKg,
                shrinkageKg,
                shrinkagePct,
                costPerKg: newCostPerKg
              }
            });
            fromStage.qtyKg = Math.max(0, fromStage.qtyKg - inputKg);
            const toStage = stageOf(to);
            const merged = calculateWeightedAverageCost(toStage.qtyKg, toStage.avgCostPerKg, outputKg, newCostPerKg);
            toStage.qtyKg = merged.totalQuantityKg;
            toStage.avgCostPerKg = merged.averageCostPerKg;
            break;
          }

          case 'PENJUALAN_GB': {
            const qty = readNum(row.quantity_kg, 'quantity_kg');
            const price = readNum(row.price_per_kg, 'price_per_kg');
            const shrink = readNum(row.scale_shrinkage_kg, 'scale_shrinkage_kg');
            if (qty <= 0) throw new Error('quantity_kg harus lebih dari 0');
            if (price <= 0) throw new Error('price_per_kg harus lebih dari 0');
            if (shrink < 0) throw new Error('scale_shrinkage_kg tidak boleh negatif');

            const gb = stageOf('GREEN_BEAN');
            if (gb.qtyKg < qty) {
              throw new Error(`Stok green bean tidak mencukupi (tersedia ${str(gb.qtyKg)} kg)`);
            }
            const customer = await findOrCreateCustomer(tx, row.customer);
            await tx.salesTransaction.create({
              data: {
                date: parseDateInput(row.date),
                customerId: customer.id,
                quantityKg: qty,
                sellingPricePerKg: price,
                scaleShrinkageKg: shrink,
                notes: row.notes.trim() === '' ? null : row.notes.trim()
              }
            });
            gb.qtyKg -= qty;
            break;
          }

          case 'PRODUKSI_BUBUK': {
            if (!['GRADE_A', 'GRADE_B'].includes(row.grade)) throw new Error('grade harus GRADE_A atau GRADE_B');
            const outputKg = readNum(row.output_kg, 'output_kg');
            const greenBeanUsed = readNum(row.green_bean_used_kg, 'green_bean_used_kg');
            const pcs = readNum(row.packaging_used_pcs, 'packaging_used_pcs');
            if (outputKg <= 0) throw new Error('output_kg harus lebih dari 0');
            if (greenBeanUsed <= 0) throw new Error('green_bean_used_kg harus lebih dari 0');
            if (pcs <= 0) throw new Error('packaging_used_pcs harus lebih dari 0');

            const gb = stageOf('GREEN_BEAN');
            if (gb.qtyKg < greenBeanUsed) {
              throw new Error(`Stok green bean tidak mencukupi (tersedia ${str(gb.qtyKg)} kg)`);
            }

            const packName = row.packaging_name.trim();
            let packagingId: string | null = null;
            if (packName) {
              const pack = await tx.packagingStock.findUnique({ where: { name: packName } });
              if (!pack) throw new Error(`kemasan "${packName}" tidak ada di master data`);
              const available = packagingQty.get(packName) ?? 0;
              if (available < pcs) {
                throw new Error(`Stok kemasan ${packName} tidak mencukupi (tersedia ${str(available)} pcs)`);
              }
              packagingId = pack.id;
              packagingQty.set(packName, available - pcs);
              await tx.packagingStock.update({
                where: { id: pack.id },
                data: { quantity: { decrement: pcs } }
              });
            }

            await tx.powderProduction.create({
              data: {
                date: parseDateInput(row.date),
                grade: row.grade,
                outputKg,
                greenBeanUsedKg: greenBeanUsed,
                packagingUsedPcs: pcs,
                packagingId
              }
            });
            gb.qtyKg -= greenBeanUsed;
            powder[row.grade as 'GRADE_A' | 'GRADE_B'] += outputKg;
            break;
          }

          case 'PENJUALAN_BUBUK': {
            if (!['GRADE_A', 'GRADE_B'].includes(row.grade)) throw new Error('grade harus GRADE_A atau GRADE_B');
            if (!['TOKO', 'WHATSAPP', 'EKSPEDISI'].includes(row.channel)) {
              throw new Error('channel harus TOKO, WHATSAPP, atau EKSPEDISI');
            }
            const qty = readNum(row.quantity_kg, 'quantity_kg');
            const price = readNum(row.selling_price, 'selling_price');
            if (qty <= 0) throw new Error('quantity_kg harus lebih dari 0');
            if (price <= 0) throw new Error('selling_price harus lebih dari 0');

            const grade = row.grade as 'GRADE_A' | 'GRADE_B';
            if (powder[grade] < qty) {
              throw new Error(`Stok ${POWDER_LABEL[grade]} tidak mencukupi (tersedia ${str(powder[grade])} kg)`);
            }
            await tx.powderSales.create({
              data: {
                date: parseDateInput(row.date),
                grade,
                quantityKg: qty,
                channel: row.channel,
                customerName: row.customer_name.trim() === '' ? null : row.customer_name.trim(),
                sellingPrice: price
              }
            });
            powder[grade] -= qty;
            break;
          }
        }
        imported++;
      } catch (error) {
        throw new ImportError(line, error instanceof Error ? error.message : String(error));
      }
    }
  });

  return { imported };
}

export { CSV_HEADERS, CSV_TEMPLATE_NAME };
