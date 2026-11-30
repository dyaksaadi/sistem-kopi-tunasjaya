// Data layer Modul 1: membaca mutasi stok dari database ke bentuk angka polos
// agar logika murni di src/lib/inventory/ tidak bergantung pada Prisma Decimal.
import { prisma } from '@/lib/prisma';
import { toNum } from '@/lib/format';
import { buildStockEvents } from '@/lib/inventory/ledger';
import type { MovementSource } from '@/lib/inventory/ledger';

/** Semua mutasi stok yang dipakai perhitungan saldo, ledger, dan peringatan. */
export async function getMovementSource(): Promise<MovementSource> {
  const [purchases, processes, salesGb, productions, powderSales] = await Promise.all([
    prisma.purchaseTransaction.findMany({
      where: { voidedAt: null },
      select: { date: true, stage: true, quantityKg: true, purchasePricePerKg: true }
    }),
    prisma.processTransaction.findMany({
      where: { voidedAt: null },
      select: { date: true, fromStage: true, toStage: true, inputKg: true, outputKg: true, costPerKg: true }
    }),
    prisma.salesTransaction.findMany({ where: { voidedAt: null }, select: { date: true, quantityKg: true } }),
    prisma.powderProduction.findMany({
      where: { voidedAt: null },
      select: {
        date: true,
        grade: true,
        outputKg: true,
        greenBeanUsedKg: true,
        packagingUsedPcs: true,
        packaging: { select: { name: true } }
      }
    }),
    prisma.powderSales.findMany({ where: { voidedAt: null }, select: { date: true, grade: true, quantityKg: true } })
  ]);

  return {
    purchases: purchases.map((p) => ({
      date: p.date,
      stage: p.stage,
      quantityKg: toNum(p.quantityKg),
      purchasePricePerKg: toNum(p.purchasePricePerKg)
    })),
    processes: processes.map((p) => ({
      date: p.date,
      fromStage: p.fromStage,
      toStage: p.toStage,
      inputKg: toNum(p.inputKg),
      outputKg: toNum(p.outputKg),
      costPerKg: toNum(p.costPerKg)
    })),
    salesGb: salesGb.map((s) => ({ date: s.date, quantityKg: toNum(s.quantityKg) })),
    productions: productions.map((p) => ({
      date: p.date,
      grade: p.grade,
      outputKg: toNum(p.outputKg),
      greenBeanUsedKg: toNum(p.greenBeanUsedKg),
      packagingUsedPcs: toNum(p.packagingUsedPcs),
      packagingName: p.packaging?.name ?? null
    })),
    powderSales: powderSales.map((s) => ({ date: s.date, grade: s.grade, quantityKg: toNum(s.quantityKg) }))
  };
}

/** Batas minimum stok (reorder point) yang diatur Owner — FR-1.3.
 *  Tahap & bubuk: tabel StockLimit. Kemasan: kolom minLimit pada PackagingStock. */
export async function getLimits(): Promise<Array<{ itemKey: string; minLimit: number }>> {
  const [rows, packaging] = await Promise.all([
    prisma.stockLimit.findMany(),
    prisma.packagingStock.findMany()
  ]);
  const limits = rows.map((r) => ({ itemKey: r.itemKey, minLimit: toNum(r.minLimit) }));
  for (const p of packaging) {
    limits.push({ itemKey: `KEMASAN:${p.name}`, minLimit: toNum(p.minLimit) });
  }
  return limits;
}

/** Stok bahan kemasan (FR-1.2). */
export async function getPackaging(): Promise<Array<{ id: string; name: string; quantity: number }>> {
  const rows = await prisma.packagingStock.findMany({ orderBy: { name: 'asc' } });
  return rows.map((r) => ({ id: r.id, name: r.name, quantity: toNum(r.quantity) }));
}

/** Pengaturan aplikasi (key -> value). */
export async function getSettings(): Promise<Record<string, string>> {
  const rows = await prisma.setting.findMany();
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

/** Penanda DATA DUMMY dari seed (PRD bagian 7). */
export async function isDummyData(): Promise<boolean> {
  const row = await prisma.setting.findUnique({ where: { key: 'data_dummy' } });
  return row?.value === 'true';
}

export async function getMovementSourceExcluding(
  kind: 'purchase' | 'process' | 'sale_gb' | 'production' | 'powder_sale',
  id: string
): Promise<MovementSource> {
  const base = await getMovementSource();
  switch (kind) {
    case 'purchase': {
      const rows = await prisma.purchaseTransaction.findMany({
        where: { voidedAt: null, NOT: { id } },
        select: { date: true, stage: true, quantityKg: true, purchasePricePerKg: true }
      });
      const purchases = rows.map((p) => ({ date: p.date, stage: p.stage, quantityKg: toNum(p.quantityKg), purchasePricePerKg: toNum(p.purchasePricePerKg) }));
      return { ...base, purchases };
    }
    case 'process': {
      const rows = await prisma.processTransaction.findMany({
        where: { voidedAt: null, NOT: { id } },
        select: { date: true, fromStage: true, toStage: true, inputKg: true, outputKg: true, costPerKg: true }
      });
      const processes = rows.map((p) => ({ date: p.date, fromStage: p.fromStage, toStage: p.toStage, inputKg: toNum(p.inputKg), outputKg: toNum(p.outputKg), costPerKg: toNum(p.costPerKg) }));
      return { ...base, processes };
    }
    case 'sale_gb': {
      const rows = await prisma.salesTransaction.findMany({
        where: { voidedAt: null, NOT: { id } },
        select: { date: true, quantityKg: true }
      });
      const salesGb = rows.map((s) => ({ date: s.date, quantityKg: toNum(s.quantityKg) }));
      return { ...base, salesGb };
    }
    case 'production': {
      const rows = await prisma.powderProduction.findMany({
        where: { voidedAt: null, NOT: { id } },
        select: { date: true, grade: true, outputKg: true, greenBeanUsedKg: true, packagingUsedPcs: true, packaging: { select: { name: true } } }
      });
      const productions = rows.map((p) => ({ date: p.date, grade: p.grade, outputKg: toNum(p.outputKg), greenBeanUsedKg: toNum(p.greenBeanUsedKg), packagingUsedPcs: toNum(p.packagingUsedPcs), packagingName: p.packaging?.name ?? null }));
      return { ...base, productions };
    }
    case 'powder_sale': {
      const rows = await prisma.powderSales.findMany({
        where: { voidedAt: null, NOT: { id } },
        select: { date: true, grade: true, quantityKg: true }
      });
      const powderSales = rows.map((s) => ({ date: s.date, grade: s.grade, quantityKg: toNum(s.quantityKg) }));
      return { ...base, powderSales };
    }
  }
}

export function assertNoNegativeStock(src: MovementSource): void {
  for (const stage of ['WET', 'DRYING', 'GREEN_BEAN'] as const) {
    const events = buildStockEvents(src).filter((e) => e.stage === stage).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    let qty = 0;
    for (const e of events) {
      if (e.kind === 'purchase' || e.kind === 'process_in') qty += e.qtyKg;
      else {
        if (qty - e.qtyKg < -1e-9) throw new Error(`Pembatalan akan membuat stok ${stage} minus (${(qty - e.qtyKg).toFixed(3)} kg).`);
        qty -= e.qtyKg;
      }
    }
  }
  const powder: Record<string, number> = { GRADE_A: 0, GRADE_B: 0 };
  const all = [
    ...src.productions.map((p) => ({ date: p.date, kind: 'prod' as const, grade: p.grade, qty: p.outputKg })),
    ...src.powderSales.map((s) => ({ date: s.date, kind: 'sale' as const, grade: s.grade, qty: s.quantityKg }))
  ].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  for (const e of all) {
    if (e.kind === 'prod') powder[e.grade] = (powder[e.grade] ?? 0) + e.qty;
    else {
      if ((powder[e.grade] ?? 0) - e.qty < -1e-9) throw new Error(`Pembatalan akan membuat stok ${e.grade} minus.`);
      powder[e.grade] = (powder[e.grade] ?? 0) - e.qty;
    }
  }
}
