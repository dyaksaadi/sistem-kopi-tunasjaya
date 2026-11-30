import { PageHeader, Card, ActionResult, AlertPill } from '@/components/ui';
import { formatKg, formatRupiah } from '@/lib/format';
import { getStageBalances } from '@/lib/services/purchases';
import { getAlerts } from '@/lib/services/ledger';

// Halaman membaca data stok terkini di server, jadi dirender per-request
export const instant = false;

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="tnum font-medium text-right">{value}</dd>
    </div>
  );
}

/**
 * FR-1.1 — Saldo stok per tahap (kopi basah → kopi jemur → green bean)
 * dengan harga beli rata-rata tertimbang. FR-1.3 — peringatan batas minimum.
 */
export default async function StokGreenBeanPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const sp = await searchParams;
  const [balances, statuses] = await Promise.all([getStageBalances(), getAlerts()]);
  const statusBy = new Map(statuses.map((s) => [s.itemKey, s]));
  const totalValue = balances.reduce((sum, b) => sum + b.totalValue, 0);
  const anyTransaction = balances.some((b) => b.qtyKg > 0);

  return (
    <div className="w-full max-w-[1800px] px-6 lg:px-8 py-8">
      <PageHeader
        title="Stok Green Bean"
        description="Saldo real-time per tahap dengan harga beli rata-rata tertimbang. Susut menaikkan harga pokok per kg; penjualan tidak mengubah rata-rata."
      />
      <ActionResult sp={sp} />

      <div className="bg-surface border border-line rounded-lg px-4 py-3 mb-4 flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <p className="text-xs text-muted">Total nilai stok (harga pokok)</p>
          <p className="text-xl font-semibold tnum">{formatRupiah(totalValue)}</p>
        </div>
        <p className="text-xs text-muted">
          {anyTransaction
            ? 'Dihitung dari seluruh transaksi pembelian, proses, penjualan, dan produksi.'
            : 'Data belum cukup — belum ada transaksi stok.'}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {balances.map((b) => {
          const status = statusBy.get(b.stage);
          return (
            <Card
              key={b.stage}
              title={b.label}
              footer={
                <span className="flex items-center justify-between gap-2">
                  <span>Peringatan</span>
                  <AlertPill level={status?.alert ?? null} />
                </span>
              }
            >
              <dl className="space-y-2 text-sm">
                <Row label="Saldo stok" value={formatKg(b.qtyKg)} />
                <Row
                  label="Harga beli rata-rata"
                  value={b.qtyKg > 0 ? `${formatRupiah(b.avgCostPerKg)}/kg` : 'Data belum cukup'}
                />
                <Row label="Nilai stok" value={b.qtyKg > 0 ? formatRupiah(b.totalValue) : '—'} />
                <Row
                  label="Batas minimum"
                  value={status?.minLimit != null ? formatKg(status.minLimit) : 'Belum diatur'}
                />
              </dl>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
