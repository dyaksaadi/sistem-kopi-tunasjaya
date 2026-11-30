import { PageHeader, Card, DataTable, ActionResult, Field, inputCls, selectCls, btnPrimary } from '@/components/ui';
import { Tabs } from '@/components/tabs';
import { formatDateWIB, formatKg, formatRupiah, wibDateKey } from '@/lib/format';
import { POWDER_LABEL } from '@/lib/inventory/ledger';
import {
  listCustomers,
  listPowderSales,
  listSalesGb,
  waMeLink,
  waMessageTemplate
} from '@/lib/services/sales';
import { createPowderSaleAction, createSaleGbAction, voidSaleGbAction, voidPowderSaleAction } from './actions';

// Halaman membaca pesan hasil aksi, jadi dirender per-request
export const instant = false;

const GB_COLUMNS = [
  { label: 'Tanggal' },
  { label: 'PT' },
  { label: 'Jumlah', align: 'right' as const },
  { label: 'Harga jual', align: 'right' as const },
  { label: 'Potongan timbangan', align: 'right' as const },
  { label: 'Catatan' },
  { label: 'Status' },
  { label: 'Aksi' }
];

const POWDER_COLUMNS = [
  { label: 'Tanggal' },
  { label: 'Grade' },
  { label: 'Jumlah', align: 'right' as const },
  { label: 'Kanal' },
  { label: 'Pelanggan' },
  { label: 'Harga jual', align: 'right' as const },
  { label: 'Status' },
  { label: 'Aksi' }
];

const CHANNEL_LABEL: Record<string, string> = {
  TOKO: 'Toko',
  WHATSAPP: 'WhatsApp',
  EKSPEDISI: 'Ekspedisi'
};

/** FR-1.1 (green bean ke PT) + FR-1.2 (Kopi Ndeso) + FR-1.4 (tombol wa.me). */
export default async function PenjualanPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const sp = await searchParams;
  const [customers, salesGb, powderSales] = await Promise.all([
    listCustomers(),
    listSalesGb(),
    listPowderSales()
  ]);
  const today = wibDateKey(new Date());

  const greenBeanPanel = (
    <div className="grid gap-6 lg:grid-cols-[340px_1fr] items-start">
      <Card title="Penjualan green bean ke PT">
        <form action={createSaleGbAction} className="space-y-3">
          <Field label="Tanggal" htmlFor="gb-date">
            <input id="gb-date" name="date" type="date" defaultValue={today} required className={inputCls} />
          </Field>
          <Field label="PT pembeli" htmlFor="gb-customerId">
            <select id="gb-customerId" name="customerId" defaultValue="" required className={selectCls}>
              <option value="" disabled>
                Pilih PT…
              </option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Jumlah (kg)" htmlFor="gb-quantityKg">
            <input
              id="gb-quantityKg"
              name="quantityKg"
              type="number"
              step="0.001"
              min="0"
              placeholder="60"
              required
              className={inputCls}
            />
          </Field>
          <Field label="Harga jual (Rp/kg)" htmlFor="gb-sellingPricePerKg">
            <input
              id="gb-sellingPricePerKg"
              name="sellingPricePerKg"
              type="number"
              step="1"
              min="0"
              placeholder="49000"
              required
              className={inputCls}
            />
          </Field>
          <Field
            label="Potongan timbangan (kg)"
            htmlFor="gb-scaleShrinkageKg"
            hint="Potongan timbangan di PT (±10–30 kg per kiriman)."
          >
            <input
              id="gb-scaleShrinkageKg"
              name="scaleShrinkageKg"
              type="number"
              step="0.001"
              min="0"
              defaultValue="0"
              className={inputCls}
            />
          </Field>
          <Field label="Catatan" htmlFor="gb-notes">
            <input id="gb-notes" name="notes" type="text" maxLength={500} placeholder="Opsional" className={inputCls} />
          </Field>
          <button type="submit" className={`${btnPrimary} w-full`}>
            Simpan penjualan
          </button>
        </form>
      </Card>

      <Card title="Riwayat penjualan green bean" description="Transaksi terbaru di atas.">
        <DataTable
          columns={GB_COLUMNS}
          empty="Belum ada penjualan green bean."
          rows={salesGb.map((s) => [
            formatDateWIB(s.date),
            s.customerName,
            formatKg(s.quantityKg),
            `${formatRupiah(s.sellingPricePerKg)}/kg`,
            formatKg(s.scaleShrinkageKg),
            s.notes ?? '—',
            s.voidedAt ? 'Dibatalkan' : 'Aktif',
            s.voidedAt ? (
              <span className="text-xs text-muted">{s.voidReason}</span>
            ) : (
              <form action={voidSaleGbAction} className="flex gap-1">
                <input type="hidden" name="id" value={s.id} />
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
  );

  const powderPanel = (
    <div className="grid gap-6 lg:grid-cols-[340px_1fr] items-start">
      <Card title="Penjualan Kopi Ndeso">
        <form action={createPowderSaleAction} className="space-y-3">
          <Field label="Tanggal" htmlFor="pw-date">
            <input id="pw-date" name="date" type="date" defaultValue={today} required className={inputCls} />
          </Field>
          <Field label="Grade" htmlFor="pw-grade">
            <select id="pw-grade" name="grade" defaultValue="GRADE_A" className={selectCls}>
              <option value="GRADE_A">{POWDER_LABEL.GRADE_A}</option>
              <option value="GRADE_B">{POWDER_LABEL.GRADE_B}</option>
            </select>
          </Field>
          <Field label="Jumlah (kg)" htmlFor="pw-quantityKg">
            <input
              id="pw-quantityKg"
              name="quantityKg"
              type="number"
              step="0.001"
              min="0"
              placeholder="5"
              required
              className={inputCls}
            />
          </Field>
          <Field label="Kanal" htmlFor="pw-channel">
            <select id="pw-channel" name="channel" defaultValue="TOKO" className={selectCls}>
              <option value="TOKO">Toko</option>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="EKSPEDISI">Ekspedisi</option>
            </select>
          </Field>
          <Field label="Pelanggan" htmlFor="pw-customerName">
            <input
              id="pw-customerName"
              name="customerName"
              type="text"
              maxLength={200}
              placeholder="Opsional"
              className={inputCls}
            />
          </Field>
          <Field label="Harga jual (Rp)" htmlFor="pw-sellingPrice">
            <input
              id="pw-sellingPrice"
              name="sellingPrice"
              type="number"
              step="1"
              min="0"
              placeholder="60000"
              required
              className={inputCls}
            />
          </Field>
          <button type="submit" className={`${btnPrimary} w-full`}>
            Simpan penjualan
          </button>
        </form>
      </Card>

      <Card title="Riwayat penjualan Kopi Ndeso" description="Transaksi terbaru di atas.">
        <DataTable
          columns={POWDER_COLUMNS}
          empty="Belum ada penjualan Kopi Ndeso."
          rows={powderSales.map((s) => [
            formatDateWIB(s.date),
            POWDER_LABEL[s.grade as 'GRADE_A' | 'GRADE_B'] ?? s.grade,
            formatKg(s.quantityKg),
            CHANNEL_LABEL[s.channel] ?? s.channel,
            s.customerName ?? '—',
            formatRupiah(s.sellingPrice),
            s.voidedAt ? 'Dibatalkan' : 'Aktif',
            s.voidedAt ? (
              <span className="text-xs text-muted">{s.voidReason}</span>
            ) : (
              <div className="flex flex-col gap-1">
                {s.channel === 'WHATSAPP' && (
                  <a
                    href={waMeLink(
                      waMessageTemplate({
                        grade: s.grade,
                        quantityKg: s.quantityKg,
                        channel: CHANNEL_LABEL[s.channel] ?? s.channel,
                        customerName: s.customerName
                      })
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center text-accent hover:underline text-xs"
                  >
                    Buka wa.me
                  </a>
                )}
                <form action={voidPowderSaleAction} className="flex gap-1">
                  <input type="hidden" name="id" value={s.id} />
                  <input name="reason" type="text" placeholder="Alasan" required className="h-8 px-2 text-xs rounded border border-line-strong bg-surface w-24" />
                  <button type="submit" className="h-8 px-2 text-xs rounded border border-line-strong bg-surface hover:bg-app">
                    Batalkan
                  </button>
                </form>
              </div>
            )
          ])}
        />
      </Card>
    </div>
  );

  return (
    <div className="w-full max-w-[1800px] px-6 lg:px-8 py-8">
      <PageHeader
        title="Penjualan"
        description="Penjualan green bean ke PT (termasuk potongan timbangan) dan penjualan Kopi Ndeso per kanal — toko, WhatsApp, ekspedisi."
      />
      <ActionResult sp={sp} />
      <Tabs
        tabs={[
          { id: 'green-bean', label: 'Green Bean ke PT', content: greenBeanPanel },
          { id: 'bubuk', label: 'Kopi Ndeso (bubuk)', content: powderPanel }
        ]}
      />
    </div>
  );
}
