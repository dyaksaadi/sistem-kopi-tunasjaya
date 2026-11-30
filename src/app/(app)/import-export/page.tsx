import { PageHeader, Card, ActionResult, Field, selectCls, btnPrimary } from '@/components/ui';
import { CSV_HEADERS, CSV_TEMPLATE_NAME, type CsvTransactionType } from '@/lib/services/csv';
import { importCsvAction } from './actions';

// Halaman membaca pesan hasil aksi dan pilihan tipe dari URL, jadi dirender per-request
export const instant = false;

type Params = { type?: string; error?: string; ok?: string };

const TYPES: Array<{ value: CsvTransactionType; label: string }> = [
  { value: 'PEMBELIAN', label: 'Pembelian' },
  { value: 'PROSES', label: 'Proses' },
  { value: 'PENJUALAN_GB', label: 'Penjualan Green Bean ke PT' },
  { value: 'PRODUKSI_BUBUK', label: 'Produksi bubuk' },
  { value: 'PENJUALAN_BUBUK', label: 'Penjualan bubuk' }
];

function isType(value: string | undefined): value is CsvTransactionType {
  if (!value) return false;
  return value in CSV_TEMPLATE_NAME;
}

/**
 * FR-1.4 — Import & export CSV semua transaksi: template unduhan, ekspor data,
 * dan import dengan validasi. Kompatibel Google Sheets (UTF-8, header jelas).
 */
export default async function ImportExportPage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const type: CsvTransactionType = isType(sp.type) ? sp.type : 'PEMBELIAN';
  const headers = CSV_HEADERS[type];
  const label = TYPES.find((t) => t.value === type)?.label ?? type;
  const exportUrl = `/api/export?type=${type}`;
  const templateUrl = `/api/export?type=${type}&template=1`;

  return (
    <div className="w-full max-w-[1800px] px-6 lg:px-8 py-8">
      <PageHeader
        title="Import / Export CSV"
        description="Alur digitalisasi bertahap: WA Business (pesanan) → Google Sheets (catat) → import CSV ke aplikasi. Semua file memakai UTF-8 dengan header jelas."
      />
      <ActionResult sp={sp} />

      <div className="grid gap-6 lg:grid-cols-[340px_1fr] items-start">
        <Card title="Pilih tipe transaksi">
          <form method="get" className="space-y-3">
            <Field label="Tipe transaksi" htmlFor="type">
              <select id="type" name="type" defaultValue={type} className={selectCls}>
                {TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </Field>
            <button type="submit" className={`${btnPrimary} w-full`}>
              Tampilkan format
            </button>
          </form>

          <div className="mt-4 space-y-2">
            <a
              href={templateUrl}
              className="block h-10 px-4 rounded-md border border-line-strong bg-surface text-ink text-sm leading-10 text-center hover:bg-app"
            >
              Unduh template {label.toLowerCase()}
            </a>
            <a
              href={exportUrl}
              className="block h-10 px-4 rounded-md border border-line-strong bg-surface text-ink text-sm leading-10 text-center hover:bg-app"
            >
              Export data {label.toLowerCase()} (CSV)
            </a>
          </div>
        </Card>

        <div className="space-y-6">
          <Card title={`Format CSV — ${label}`} description="Header wajib persis seperti di bawah ini.">
            <code className="block text-xs bg-app border border-line rounded-md px-3 py-2 overflow-x-auto">
              {headers.join(',')}
            </code>
            <p className="text-xs text-faint mt-2">
              Format tanggal <span className="tnum">YYYY-MM-DD</span>, angka memakai titik sebagai pemisah desimal
              (contoh <span className="tnum">15000</span> atau <span className="tnum">8.2</span>), satuan kg untuk kopi
              dan pcs untuk kemasan.
            </p>
          </Card>

          <Card title="Import CSV" description="Seluruh baris divalidasi lebih dulu; bila ada yang tidak valid, impor dibatalkan.">
            <form action={importCsvAction} className="space-y-3">
              <input type="hidden" name="type" value={type} />
              <Field label="File CSV" htmlFor="file" hint="Maksimal satu file per proses. Baris pertama harus header.">
                <input
                  id="file"
                  name="file"
                  type="file"
                  accept=".csv,text/csv"
                  required
                  className="block w-full text-sm file:mr-3 file:h-10 file:px-4 file:rounded-md file:border file:border-line-strong file:bg-surface file:text-sm file:text-ink"
                />
              </Field>
              <button type="submit" className={`${btnPrimary}`}>
                Import ke aplikasi
              </button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
