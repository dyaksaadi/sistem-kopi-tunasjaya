import { PageHeader, Card, DataTable, ActionResult, StatusPill, Field, inputCls, btnPrimary } from '@/components/ui';
import { formatDateWIB, formatKg, formatNumber, wibDateKey } from '@/lib/format';
import { listHarvest } from '@/lib/services/harvest';
import { createHarvestAction } from './actions';

// Halaman membaca pesan hasil aksi, jadi dirender per-request
export const instant = false;

const COLUMNS = [
  { label: 'Musim panen' },
  { label: 'Mulai' },
  { label: 'Selesai' },
  { label: 'Target', align: 'right' as const },
  { label: 'Realisasi', align: 'right' as const },
  { label: 'Pencapaian', align: 'right' as const },
  { label: 'Status' }
];

function progressTone(pct: number): 'ok' | 'warn' | 'danger' {
  if (pct >= 80) return 'ok';
  if (pct >= 40) return 'warn';
  return 'danger';
}

/**
 * FR-1.5 — Tabel Musim Panen (nama, target kg, tanggal mulai/selesai) + realisasi vs target.
 * Realisasi = total kg pembelian dari petani dalam rentang musim (asumsi, docs/OPEN_QUESTIONS.md).
 */
export default async function MusimPanenPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const sp = await searchParams;
  const harvests = await listHarvest();
  const today = wibDateKey(new Date());

  return (
    <div className="w-full max-w-[1800px] px-6 lg:px-8 py-8">
      <PageHeader
        title="Musim Panen"
        description="Tabel musim panen beserta realisasi (kg dibeli dari petani) terhadap target."
      />
      <ActionResult sp={sp} />

      <div className="grid gap-6 lg:grid-cols-[340px_1fr] items-start">
        <Card title="Musim panen baru">
          <form action={createHarvestAction} className="space-y-3">
            <Field label="Nama musim" htmlFor="seasonName">
              <input
                id="seasonName"
                name="seasonName"
                type="text"
                maxLength={100}
                placeholder="Musim Panen 2027"
                required
                className={inputCls}
              />
            </Field>
            <Field label="Target (kg)" htmlFor="targetKg">
              <input
                id="targetKg"
                name="targetKg"
                type="number"
                step="0.001"
                min="0"
                placeholder="5000"
                required
                className={inputCls}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Mulai" htmlFor="startDate">
                <input id="startDate" name="startDate" type="date" defaultValue={today} required className={inputCls} />
              </Field>
              <Field label="Selesai" htmlFor="endDate">
                <input id="endDate" name="endDate" type="date" defaultValue={today} required className={inputCls} />
              </Field>
            </div>
            <button type="submit" className={`${btnPrimary} w-full`}>
              Simpan musim panen
            </button>
          </form>
        </Card>

        <Card title="Daftar musim panen" description="Realisasi dihitung dari transaksi pembelian petani pada rentang tanggal.">
          <DataTable
            columns={COLUMNS}
            empty="Belum ada musim panen."
            rows={harvests.map((h) => [
              h.seasonName,
              formatDateWIB(h.startDate),
              formatDateWIB(h.endDate),
              formatKg(h.targetKg),
              formatKg(h.realizedKg),
              `${formatNumber(h.progress.pct, 1)}%`,
              <StatusPill key={h.id} tone={progressTone(h.progress.pct)}>
                {h.progress.pct >= 100 ? 'Tercapai' : h.progress.pct >= 40 ? 'Berjalan' : 'Perlu perhatian'}
              </StatusPill>
            ])}
          />
        </Card>
      </div>
    </div>
  );
}
