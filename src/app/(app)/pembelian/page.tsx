import { PageHeader, Card, DataTable, ActionResult, Field, inputCls, selectCls, btnPrimary } from '@/components/ui';
import { formatDateWIB, formatKg, formatRupiah, wibDateKey } from '@/lib/format';
import { STAGE_LABEL, type StockStage } from '@/lib/inventory/ledger';
import { listPurchases, listSuppliers } from '@/lib/services/purchases';
import { createPurchaseAction, voidPurchaseAction } from './actions';

// Halaman membaca pesan hasil aksi (?error=/ ?ok=), jadi dirender per-request
export const instant = false;

const COLUMNS = [
  { label: 'Tanggal' },
  { label: 'Petani / pemasok' },
  { label: 'Tahap' },
  { label: 'Jumlah', align: 'right' as const },
  { label: 'Harga beli', align: 'right' as const },
  { label: 'Total', align: 'right' as const },
  { label: 'Bayar' },
  { label: 'Status' },
  { label: 'Aksi' }
];

/** Transaksi Pembelian (tanggal, petani, tahap, kg, harga/kg, metode bayar). */
export default async function PembelianPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const sp = await searchParams;
  const [purchases, suppliers] = await Promise.all([listPurchases(), listSuppliers()]);
  const today = wibDateKey(new Date());

  return (
    <div className="w-full max-w-[1800px] px-6 lg:px-8 py-8">
      <PageHeader
        title="Pembelian"
        description="Catat pembelian kopi dari petani. Harga beli rata-rata dihitung otomatis dari seluruh transaksi."
      />
      <ActionResult sp={sp} />

      <div className="grid gap-6 lg:grid-cols-[340px_1fr] items-start">
        <Card title="Transaksi baru">
          <form action={createPurchaseAction} className="space-y-3">
            <Field label="Tanggal" htmlFor="date">
              <input id="date" name="date" type="date" defaultValue={today} required className={inputCls} />
            </Field>
            <Field label="Petani / pemasok" htmlFor="supplierId">
              <select id="supplierId" name="supplierId" defaultValue="" required className={selectCls}>
                <option value="" disabled>
                  Pilih petani…
                </option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — {s.region}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Tahap" htmlFor="stage">
              <select id="stage" name="stage" defaultValue="WET" className={selectCls}>
                <option value="WET">{STAGE_LABEL.WET}</option>
                <option value="DRYING">{STAGE_LABEL.DRYING}</option>
                <option value="GREEN_BEAN">{STAGE_LABEL.GREEN_BEAN}</option>
              </select>
            </Field>
            <Field label="Jumlah (kg)" htmlFor="quantityKg">
              <input
                id="quantityKg"
                name="quantityKg"
                type="number"
                step="0.001"
                min="0"
                placeholder="150"
                required
                className={inputCls}
              />
            </Field>
            <Field label="Harga beli (Rp/kg)" htmlFor="purchasePricePerKg">
              <input
                id="purchasePricePerKg"
                name="purchasePricePerKg"
                type="number"
                step="1"
                min="0"
                placeholder="15000"
                required
                className={inputCls}
              />
            </Field>
            <Field label="Metode bayar" htmlFor="paymentMethod">
              <select id="paymentMethod" name="paymentMethod" defaultValue="TUNAI" className={selectCls}>
                <option value="TUNAI">Tunai</option>
                <option value="TRANSFER">Transfer</option>
              </select>
            </Field>
            <button type="submit" className={`${btnPrimary} w-full`}>
              Simpan transaksi
            </button>
          </form>
        </Card>

        <Card title="Riwayat pembelian" description="Transaksi terbaru di atas.">
          <DataTable
            columns={COLUMNS}
            empty="Belum ada transaksi pembelian."
            rows={purchases.map((p) => [
              formatDateWIB(p.date),
              p.supplierName,
              STAGE_LABEL[p.stage as StockStage] ?? p.stage,
              formatKg(p.quantityKg),
              formatRupiah(p.purchasePricePerKg),
              formatRupiah(p.total),
              p.paymentMethod === 'TUNAI' ? 'Tunai' : 'Transfer',
              p.voidedAt ? 'Dibatalkan' : 'Aktif',
              p.voidedAt ? (
                <span className="text-xs text-muted">{p.voidReason}</span>
              ) : (
                <form action={voidPurchaseAction} className="flex gap-1">
                  <input type="hidden" name="id" value={p.id} />
                  <input
                    name="reason"
                    type="text"
                    placeholder="Alasan"
                    required
                    className="h-8 px-2 text-xs rounded border border-line-strong bg-surface w-24"
                  />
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
