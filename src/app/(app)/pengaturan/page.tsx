import Link from 'next/link';
import { requireRole } from '@/lib/auth';
import { PageHeader, Card, ActionResult, Notice, AlertPill, Field, inputCls, btnPrimary } from '@/components/ui';
import { formatNumber } from '@/lib/format';
import { getAlerts } from '@/lib/services/ledger';
import { getPackaging, getSettings } from '@/lib/services/movements';
import { saveLimitsAction, saveSettingsAction } from './actions';

// Halaman membaca session Owner dan pesan hasil aksi, jadi dirender per-request
export const instant = false;

const DENIED = (
  <div className="w-full max-w-[1800px] px-6 lg:px-8 py-8">
    <h1 className="text-2xl font-semibold mb-2">Pengaturan</h1>
    <Notice tone="error">
      Akses ditolak: halaman ini khusus Owner. Silakan lanjut ke halaman input data.
    </Notice>
    <Link
      href="/pembelian"
      className="inline-flex items-center h-10 px-4 rounded-md bg-accent hover:bg-accent-hover text-white text-sm font-medium"
    >
      Buka Pembelian
    </Link>
  </div>
);

/**
 * FR-1.3 — Pengaturan Batas Minimum (reorder point) per item, diatur Owner.
 * Penjagaan role dilakukan di server (bukan hanya menyembunyikan menu).
 */
export default async function PengaturanPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  try {
    await requireRole('OWNER');
  } catch {
    return DENIED;
  }

  const sp = await searchParams;
  const [statuses, packaging, settings] = await Promise.all([getAlerts(), getPackaging(), getSettings()]);
  const packagingIdByName = new Map(packaging.map((p) => [p.name, p.id]));

  return (
    <div className="w-full max-w-[1800px] px-6 lg:px-8 py-8">
      <PageHeader
        title="Pengaturan"
        description="Batas minimum (reorder point) per item. Level amber muncul saat stok mendekati batas, merah saat di bawah batas."
      />
      <ActionResult sp={sp} />

      <Notice tone="info">
        Semua angka di bawah adalah asumsi awal dan perlu konfirmasi pemilik usaha. Kosongkan kolom untuk menghapus
        batas tahap/bubuk.
      </Notice>

      <Card title="Batas minimum stok">
        <form action={saveLimitsAction}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-line-strong">
                  <th scope="col" className="py-2 pr-4 text-left text-xs font-medium text-muted">
                    Item
                  </th>
                  <th scope="col" className="py-2 pr-4 text-right text-xs font-medium text-muted">
                    Saldo saat ini
                  </th>
                  <th scope="col" className="py-2 pr-4 text-left text-xs font-medium text-muted">
                    Peringatan
                  </th>
                  <th scope="col" className="py-2 text-left text-xs font-medium text-muted">
                    Batas minimum
                  </th>
                </tr>
              </thead>
              <tbody>
                {statuses.map((s) => {
                  const isPackaging = s.itemKey.startsWith('KEMASAN:');
                  const name = isPackaging ? s.itemKey.slice('KEMASAN:'.length) : null;
                  const fieldId = isPackaging
                    ? `pack_${packagingIdByName.get(name ?? '') ?? ''}`
                    : `limit_${s.itemKey}`;
                  return (
                    <tr key={s.itemKey} className="border-b border-line last:border-b-0">
                      <td className="py-2 pr-4">
                        {s.label}
                        <span className="block text-xs text-faint">
                          {s.unit === 'KG' ? 'satuan kg' : 'satuan pcs'}
                          {isPackaging ? ' · kemasan' : ''}
                        </span>
                      </td>
                      <td className="py-2 pr-4 text-right tnum">{formatNumber(s.qty, 3)}</td>
                      <td className="py-2 pr-4">
                        <AlertPill level={s.alert} />
                      </td>
                      <td className="py-2">
                        <label htmlFor={fieldId} className="sr-only">
                          Batas minimum {s.label}
                        </label>
                        <input
                          id={fieldId}
                          name={fieldId}
                          type="number"
                          step="0.001"
                          min="0"
                          defaultValue={s.minLimit ?? ''}
                          placeholder="Tidak diatur"
                          className={`${inputCls} w-36`}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="mt-4">
            <button type="submit" className={btnPrimary}>
              Simpan batas minimum
            </button>
          </div>
        </form>
      </Card>

      <Card title="Pengaturan peramalan & konversi" description="Hanya Owner. Semua nilai ditandai ASUMSI, perlu konfirmasi pemilik usaha." className="mt-6">
        <form action={saveSettingsAction} className="grid gap-3 sm:grid-cols-2 max-w-[640px]">
          <Field label="α SES (0–1)" htmlFor="ses_alpha">
            <input id="ses_alpha" name="ses_alpha" type="number" step="0.01" min="0" max="1" defaultValue={settings.ses_alpha ?? '0.3'} className={inputCls} />
          </Field>
          <Field label="Ambang tren (%)" htmlFor="trend_threshold_pct">
            <input id="trend_threshold_pct" name="trend_threshold_pct" type="number" step="0.1" min="0" defaultValue={settings.trend_threshold_pct ?? '2.0'} className={inputCls} />
          </Field>
          <Field label="Margin minimum (%)" htmlFor="min_margin_pct">
            <input id="min_margin_pct" name="min_margin_pct" type="number" step="0.1" min="0" defaultValue={settings.min_margin_pct ?? '5.0'} className={inputCls} />
          </Field>
          <Field label="Rendemen sangrai (kg bubuk per kg green bean)" htmlFor="bean_to_powder_ratio">
            <input id="bean_to_powder_ratio" name="bean_to_powder_ratio" type="number" step="0.01" min="0" defaultValue={settings.bean_to_powder_ratio ?? '0.85'} className={inputCls} />
          </Field>
          <Field label="Porsi beras jagung Grade B (0–1)" htmlFor="grade_b_corn_ratio">
            <input id="grade_b_corn_ratio" name="grade_b_corn_ratio" type="number" step="0.01" min="0" max="1" defaultValue={settings.grade_b_corn_ratio ?? '0.30'} className={inputCls} />
          </Field>
          <Field label="Kurs USD→IDR" htmlFor="usd_to_idr_rate" hint="Kosongkan jika tidak memakai USD/ton.">
            <input id="usd_to_idr_rate" name="usd_to_idr_rate" type="number" step="0.01" min="0" defaultValue={settings.usd_to_idr_rate ?? ''} className={inputCls} />
          </Field>
          <Field label="Faktor ton→kg" htmlFor="ton_to_kg_factor">
            <input id="ton_to_kg_factor" name="ton_to_kg_factor" type="number" step="1" min="1" defaultValue={settings.ton_to_kg_factor ?? '1000'} className={inputCls} />
          </Field>
          <div className="sm:col-span-2 lg:col-span-3">
            <button type="submit" className={btnPrimary}>Simpan pengaturan</button>
          </div>
        </form>
      </Card>
    </div>
  );
}
