import { PageHeader, Card, DataTable, ActionResult } from '@/components/ui';
import { formatDateWIB, formatKg, formatNumber, formatRupiah, wibDateKey } from '@/lib/format';
import { STAGE_LABEL, type StockStage } from '@/lib/inventory/ledger';
import { getStageBalances, listProcesses } from '@/lib/services/processes';
import { ProcessForm } from './process-form';
import { createProcessAction, voidProcessAction } from './actions';

// Halaman membaca pesan hasil aksi, jadi dirender per-request
export const instant = false;

type ProcessStage = 'WET' | 'DRYING';

const COLUMNS = [
  { label: 'Tanggal' },
  { label: 'Dari' },
  { label: 'Ke' },
  { label: 'Masuk', align: 'right' as const },
  { label: 'Keluar', align: 'right' as const },
  { label: 'Susut', align: 'right' as const },
  { label: 'Susut %', align: 'right' as const },
  { label: 'Harga pokok baru', align: 'right' as const },
  { label: 'Status' },
  { label: 'Aksi' }
];

/** FR-1.1 — Transaksi Proses perpindahan tahap dengan susut kg & % otomatis. */
export default async function ProsesPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const sp = await searchParams;
  const [balances, processes] = await Promise.all([getStageBalances(), listProcesses()]);

  const available = balances
    .filter((b): b is (typeof balances)[number] & { stage: ProcessStage } => b.stage === 'WET' || b.stage === 'DRYING')
    .map((b) => ({ stage: b.stage as ProcessStage, qtyKg: b.qtyKg, avgCostPerKg: b.avgCostPerKg }));

  return (
    <div className="w-full max-w-[1800px] px-6 lg:px-8 py-8">
      <PageHeader
        title="Proses"
        description="Perpindahan tahap kopi basah → kopi jemur → green bean. Susut kg dan susut % dihitung otomatis, dan susut menaikkan harga pokok per kg."
      />
      <ActionResult sp={sp} />

      <div className="grid gap-6 lg:grid-cols-[340px_1fr] items-start">
        <Card title="Transaksi baru">
          <ProcessForm action={createProcessAction} today={wibDateKey(new Date())} available={available} />
        </Card>

        <Card title="Riwayat proses" description="Transaksi terbaru di atas.">
          <DataTable
            columns={COLUMNS}
            empty="Belum ada transaksi proses."
            rows={processes.map((p) => [
              formatDateWIB(p.date),
              STAGE_LABEL[p.fromStage as StockStage] ?? p.fromStage,
              STAGE_LABEL[p.toStage as StockStage] ?? p.toStage,
              formatKg(p.inputKg),
              formatKg(p.outputKg),
              formatKg(p.shrinkageKg),
              `${formatNumber(p.shrinkagePct, 1)}%`,
              `${formatRupiah(p.costPerKg)}/kg`,
              p.voidedAt ? 'Dibatalkan' : 'Aktif',
              p.voidedAt ? (
                <span className="text-xs text-muted">{p.voidReason}</span>
              ) : (
                <form action={voidProcessAction} className="flex gap-1">
                  <input type="hidden" name="id" value={p.id} />
                  <input name="reason" type="text" placeholder="Alasan" required className="h-8 px-2 text-xs rounded border border-line-strong bg-surface w-24" />
                  <button type="submit" className="h-8 px-2 text-xs rounded border border-line-strong bg-surface hover:bg-app">
                    Batalkan
                  </button>
                </form>
              )
            ])}
          />
        </Card>
      </div>
    </div>
  );
}
