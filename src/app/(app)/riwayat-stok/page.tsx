import Link from 'next/link';
import { PageHeader, Card, DataTable, ActionResult, AlertPill, Field, inputCls, selectCls, btnPrimary, btnSecondary, NotEnoughData } from '@/components/ui';
import { formatDateWIB, formatNumber } from '@/lib/format';
import { getAlerts, getLedger } from '@/lib/services/ledger';

// Halaman membaca filter dari URL (?item=&from=&to=), jadi dirender per-request
export const instant = false;

type Params = { item?: string; from?: string; to?: string; error?: string; ok?: string };

const LEDGER_COLUMNS = [
  { label: 'Tanggal' },
  { label: 'Item' },
  { label: 'Masuk', align: 'right' as const },
  { label: 'Keluar', align: 'right' as const },
  { label: 'Satuan' }
];

const ALERT_COLUMNS = [
  { label: 'Item' },
  { label: 'Saldo', align: 'right' as const },
  { label: 'Batas minimum', align: 'right' as const },
  { label: 'Peringatan' }
];

/** FR-1.3 — Riwayat stok masuk/keluar per tanggal (filter item & rentang) + peringatan batas minimum. */
export default async function RiwayatStokPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const itemKey = sp.item && sp.item !== '' ? sp.item : undefined;

  const [statuses, ledger] = await Promise.all([
    getAlerts(),
    getLedger({ itemKey, from: sp.from || undefined, to: sp.to || undefined })
  ]);

  const totals = ledger.reduce(
    (acc, e) => ({ inQty: acc.inQty + e.inQty, outQty: acc.outQty + e.outQty }),
    { inQty: 0, outQty: 0 }
  );
  const selected = itemKey ? statuses.find((s) => s.itemKey === itemKey) : null;
  const hasFilter = Boolean(itemKey || sp.from || sp.to);

  return (
    <div className="w-full max-w-[1800px] px-6 lg:px-8 py-8">
      <PageHeader
        title="Riwayat Stok"
        description="Riwayat masuk/keluar per tanggal per item, plus peringatan batas minimum (amber mendekati, merah di bawah)."
      />
      <ActionResult sp={sp} />

      <Card title="Filter" className="mb-6">
        <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto] items-end">
          <Field label="Item" htmlFor="item">
            <select id="item" name="item" defaultValue={itemKey ?? ''} className={selectCls}>
              <option value="">Semua item</option>
              {statuses.map((s) => (
                <option key={s.itemKey} value={s.itemKey}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Dari tanggal" htmlFor="from">
            <input id="from" name="from" type="date" defaultValue={sp.from ?? ''} className={inputCls} />
          </Field>
          <Field label="Sampai tanggal" htmlFor="to">
            <input id="to" name="to" type="date" defaultValue={sp.to ?? ''} className={inputCls} />
          </Field>
          <div className="flex gap-2">
            <button type="submit" className={btnPrimary}>
              Terapkan
            </button>
            {hasFilter && (
              <Link href="/riwayat-stok" className={`${btnSecondary} inline-flex items-center`}>
                Reset
              </Link>
            )}
          </div>
        </form>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px] items-start">
        <Card
          title="Mutasi stok"
          description={
            selected
              ? `Item: ${selected.label}${sp.from || sp.to ? ' · rentang tanggal dipilih' : ''}`
              : 'Semua item, terbaru di atas.'
          }
          footer={
            selected ? (
              <span className="flex gap-6">
                <span>
                  Total masuk: <span className="tnum text-ink">{formatNumber(totals.inQty, 3)}</span>{' '}
                  {selected.unit === 'KG' ? 'kg' : 'pcs'}
                </span>
                <span>
                  Total keluar: <span className="tnum text-ink">{formatNumber(totals.outQty, 3)}</span>{' '}
                  {selected.unit === 'KG' ? 'kg' : 'pcs'}
                </span>
              </span>
            ) : (
              <span>{ledger.length} baris mutasi</span>
            )
          }
        >
          {ledger.length === 0 ? (
            <NotEnoughData>
              Data belum cukup — tidak ada mutasi stok pada filter ini.
            </NotEnoughData>
          ) : (
            <DataTable
              columns={LEDGER_COLUMNS}
              rows={ledger.map((e) => [
                formatDateWIB(`${e.dateKey}T12:00:00.000Z`),
                statuses.find((s) => s.itemKey === e.itemKey)?.label ?? e.itemKey,
                formatNumber(e.inQty, 3),
                formatNumber(e.outQty, 3),
                e.unit === 'KG' ? 'kg' : 'pcs'
              ])}
            />
          )}
        </Card>

        <Card title="Peringatan batas minimum" description="Level amber dan red per item.">
          <DataTable
            columns={ALERT_COLUMNS}
            empty="Belum ada item stok."
            rows={statuses.map((s) => [
              s.label,
              formatNumber(s.qty, 3),
              s.minLimit != null ? formatNumber(s.minLimit, 3) : 'Belum diatur',
              <AlertPill key={s.itemKey} level={s.alert} />
            ])}
          />
          <p className="text-xs text-faint mt-3">
            Batas minimum diatur Owner di halaman Pengaturan. Satuan stok: kg untuk kopi dan bubuk, pcs untuk kemasan.
          </p>
        </Card>
      </div>
    </div>
  );
}
