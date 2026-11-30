import {
  PageHeader,
  Card,
  DataTable,
  ActionResult,
  AlertPill,
  Field,
  inputCls,
  selectCls,
  btnPrimary
} from '@/components/ui';
import { formatDateWIB, formatKg, formatNumber, formatPcs, formatRupiah, wibDateKey } from '@/lib/format';
import { POWDER_LABEL } from '@/lib/inventory/ledger';
import { getSettings } from '@/lib/services/movements';
import { getAlerts } from '@/lib/services/ledger';
import { getPowderStock, listProductions } from '@/lib/services/powder';
import { createProductionAction, voidProductionAction } from './actions';

// Halaman membaca data stok terkini di server, jadi dirender per-request
export const instant = false;

const PACK_COLUMNS = [
  { label: 'Bahan kemasan' },
  { label: 'Stok', align: 'right' as const },
  { label: 'Batas minimum', align: 'right' as const },
  { label: 'Peringatan' }
];

const PRODUCTION_COLUMNS = [
  { label: 'Tanggal' },
  { label: 'Grade' },
  { label: 'Hasil', align: 'right' as const },
  { label: 'Green bean dipakai', align: 'right' as const },
  { label: 'Kemasan' },
  { label: 'Terpakai', align: 'right' as const },
  { label: 'Status' },
  { label: 'Aksi' }
];

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="tnum font-medium text-right">{value}</dd>
    </div>
  );
}

/**
 * FR-1.2 — Stok Kopi Ndeso Grade A/B + stok bahan kemasan, form Produksi bubuk.
 * FR-1.3 — peringatan batas minimum per item.
 */
export default async function StokKopiNdesoPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const sp = await searchParams;
  const [stock, statuses, productions, settings] = await Promise.all([
    getPowderStock(),
    getAlerts(),
    listProductions(),
    getSettings()
  ]);
  const statusBy = new Map(statuses.map((s) => [s.itemKey, s]));
  const ratio = Number(settings.bean_to_powder_ratio) > 0 ? Number(settings.bean_to_powder_ratio) : 0.85;
  const today = wibDateKey(new Date());

  const grades: Array<'GRADE_A' | 'GRADE_B'> = ['GRADE_A', 'GRADE_B'];

  return (
    <div className="w-full max-w-[1800px] px-6 lg:px-8 py-8">
      <PageHeader
        title="Stok Kopi Ndeso & Kemasan"
        description="Saldo Grade A dan Grade B (produksi dikurangi penjualan), stok bahan kemasan, dan transaksi produksi bubuk."
      />
      <ActionResult sp={sp} />

      <div className="grid gap-4 md:grid-cols-2 mb-4">
        {grades.map((grade) => {
          const itemKey = grade === 'GRADE_A' ? 'POWDER_A' : 'POWDER_B';
          const status = statusBy.get(itemKey);
          const qty = stock.balances[grade];
          return (
            <Card
              key={grade}
              title={POWDER_LABEL[grade]}
              footer={
                <span className="flex items-center justify-between gap-2">
                  <span>Peringatan</span>
                  <AlertPill level={status?.alert ?? null} />
                </span>
              }
            >
              <dl className="space-y-2 text-sm">
                <Row label="Saldo stok" value={formatKg(qty)} />
                <Row
                  label="Batas minimum"
                  value={status?.minLimit != null ? formatKg(status.minLimit) : 'Belum diatur'}
                />
              </dl>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-[340px_1fr] items-start">
        <div className="space-y-6">
          <Card title="Transaksi produksi baru" description="Green bean keluar dan kemasan berkurang otomatis.">
            <form action={createProductionAction} className="space-y-3">
              <Field label="Tanggal" htmlFor="pr-date">
                <input id="pr-date" name="date" type="date" defaultValue={today} required className={inputCls} />
              </Field>
              <Field label="Grade" htmlFor="pr-grade">
                <select id="pr-grade" name="grade" defaultValue="GRADE_A" className={selectCls}>
                  <option value="GRADE_A">{POWDER_LABEL.GRADE_A}</option>
                  <option value="GRADE_B">{POWDER_LABEL.GRADE_B}</option>
                </select>
              </Field>
              <Field label="Hasil bubuk (kg)" htmlFor="pr-outputKg">
                <input
                  id="pr-outputKg"
                  name="outputKg"
                  type="number"
                  step="0.001"
                  min="0"
                  placeholder="4"
                  required
                  className={inputCls}
                />
              </Field>
              <Field
                label="Green bean terpakai (kg)"
                htmlFor="pr-greenBeanUsedKg"
                hint={`Kosongkan untuk menghitung otomatis: kg hasil ÷ rasio konversi (${formatNumber(ratio, 2)}).`}
              >
                <input
                  id="pr-greenBeanUsedKg"
                  name="greenBeanUsedKg"
                  type="number"
                  step="0.001"
                  min="0"
                  placeholder="Otomatis"
                  className={inputCls}
                />
              </Field>
              <Field label="Kemasan" htmlFor="pr-packagingId">
                <select id="pr-packagingId" name="packagingId" defaultValue="" required className={selectCls}>
                  <option value="" disabled>
                    Pilih kemasan…
                  </option>
                  {stock.packaging.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (stok {formatNumber(p.quantity, 0)} pcs)
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Kemasan terpakai (pcs)" htmlFor="pr-packagingUsedPcs">
                <input
                  id="pr-packagingUsedPcs"
                  name="packagingUsedPcs"
                  type="number"
                  step="1"
                  min="0"
                  placeholder="16"
                  required
                  className={inputCls}
                />
              </Field>
              <button type="submit" className={`${btnPrimary} w-full`}>
                Simpan produksi
              </button>
            </form>
          </Card>

          <Card title="Stok bahan kemasan">
            <DataTable
              columns={PACK_COLUMNS}
              empty="Belum ada stok kemasan."
              rows={stock.packaging.map((p) => {
                const status = statusBy.get(`KEMASAN:${p.name}`);
                return [
                  p.name,
                  formatPcs(p.quantity),
                  status?.minLimit != null ? formatPcs(status.minLimit) : 'Belum diatur',
                  <AlertPill key={p.id} level={status?.alert ?? null} />
                ];
              })}
            />
          </Card>
        </div>

        <Card title="Riwayat produksi" description="Transaksi terbaru di atas.">
          <DataTable
            columns={PRODUCTION_COLUMNS}
            empty="Belum ada transaksi produksi."
            rows={productions.map((p) => [
              formatDateWIB(p.date),
              POWDER_LABEL[p.grade as 'GRADE_A' | 'GRADE_B'] ?? p.grade,
              formatKg(p.outputKg),
              formatKg(p.greenBeanUsedKg),
              p.packagingName ?? '—',
              formatPcs(p.packagingUsedPcs),
              p.voidedAt ? 'Dibatalkan' : 'Aktif',
              p.voidedAt ? (
                <span className="text-xs text-muted">{p.voidReason}</span>
              ) : (
                <form action={voidProductionAction} className="flex gap-1">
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
