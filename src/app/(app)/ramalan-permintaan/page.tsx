import {
  PageHeader,
  Card,
  Field,
  inputCls,
  selectCls,
  btnPrimary,
  NotEnoughData
} from '@/components/ui';
import { formatRupiah, formatNumber, formatKg } from '@/lib/format';
import { getSettings } from '@/lib/services/movements';
import { computeDemandForecast } from '@/lib/services/forecast';
import { getStageBalances } from '@/lib/services/purchases';
import { getPowderStock } from '@/lib/services/powder';

// Halaman membaca data, jadi dirender per-request
export const instant = false;

export default async function RamalanPermintaanPage() {
  const [settings, forecast, balances, powderStock] = await Promise.all([
    getSettings(),
    computeDemandForecast('weekly', 8),
    getStageBalances(),
    getPowderStock()
  ]);

  const beanToPowderRatio = Number(settings.bean_to_powder_ratio) > 0 ? Number(settings.bean_to_powder_ratio) : 0.85;
  const cornRatio = Number(settings.grade_b_corn_ratio) >= 0 ? Number(settings.grade_b_corn_ratio) : 0.30;
  const greenBeanStock = balances.find((b) => b.stage === 'GREEN_BEAN')?.qtyKg ?? 0;

  const totalGbNeed =
    forecast.gradeA.greenBeanRequirement + forecast.gradeB.greenBeanRequirement;

  return (
    <div className="w-full max-w-[1800px] px-6 lg:px-8 py-8">
      <PageHeader
        title="Ramalan Permintaan Kopi Ndeso"
        description="Estimasi kebutuhan produksi dan penjualan per grade (Moving Average). Agregasi mingguan, awal minggu = Senin. Minggu tanpa penjualan dihitung 0."
      />

      <div className="grid gap-4 md:grid-cols-2 mb-6">
        <Card title="Grade A (Robusta murni)">
          <p className="text-xs text-muted mb-2">Estimasi kebutuhan per minggu</p>
          <p className="text-xl font-semibold tnum">{formatKg(forecast.gradeA.estimatedDemand)}</p>
          <p className="text-xs text-muted mt-2">Kebutuhan green bean: {formatKg(forecast.gradeA.greenBeanRequirement)}</p>
          <p className="text-xs text-muted">Stok bubuk saat ini: {formatKg(forecast.gradeA.currentStock)}</p>
          {forecast.gradeA.stockoutRisk && (
            <p className="text-sm text-danger-ink bg-danger-bg border border-danger-line rounded-md px-3 py-2 mt-3">
              Peringatan: potensi stockout (stok &lt; estimasi kebutuhan).
            </p>
          )}
          {forecast.gradeA.overstock && (
            <p className="text-sm text-warn-ink bg-warn-bg border border-warn-line rounded-md px-3 py-2 mt-3">
              Indikasi penumpukan (stok &gt; 2× estimasi kebutuhan).
            </p>
          )}
        </Card>
        <Card title="Grade B (campur beras jagung)">
          <p className="text-xs text-muted mb-2">Estimasi kebutuhan per minggu</p>
          <p className="text-xl font-semibold tnum">{formatKg(forecast.gradeB.estimatedDemand)}</p>
          <p className="text-xs text-muted mt-2">Kebutuhan green bean: {formatKg(forecast.gradeB.greenBeanRequirement)}</p>
          <p className="text-xs text-muted">Stok bubuk saat ini: {formatKg(forecast.gradeB.currentStock)}</p>
          {forecast.gradeB.stockoutRisk && (
            <p className="text-sm text-danger-ink bg-danger-bg border border-danger-line rounded-md px-3 py-2 mt-3">
              Peringatan: potensi stockout (stok &lt; estimasi kebutuhan).
            </p>
          )}
          {forecast.gradeB.overstock && (
            <p className="text-sm text-warn-ink bg-warn-bg border border-warn-line rounded-md px-3 py-2 mt-3">
              Indikasi penumpukan (stok &gt; 2× estimasi kebutuhan).
            </p>
          )}
        </Card>
      </div>

      <Card title="Ringkasan kebutuhan green bean per minggu" className="mb-6">
        <div className="grid gap-3 sm:grid-cols-3 text-sm">
          <div>
            <p className="text-muted text-xs">Grade A</p>
            <p className="font-semibold tnum">{formatKg(forecast.gradeA.greenBeanRequirement)}</p>
          </div>
          <div>
            <p className="text-muted text-xs">Grade B</p>
            <p className="font-semibold tnum">{formatKg(forecast.gradeB.greenBeanRequirement)}</p>
          </div>
          <div>
            <p className="text-muted text-xs">Total</p>
            <p className="font-semibold tnum">{formatKg(totalGbNeed)}</p>
          </div>
        </div>
        <p className="text-xs text-faint mt-3">
          Stok green bean saat ini: {formatKg(greenBeanStock)}. Kebutuhan per minggu di atas adalah estimasi; bulanan = ×4 (perkiraan). Rasio green bean→bubuk = {beanToPowderRatio}; porsi beras jagung Grade B = {(cornRatio * 100).toFixed(0)}%.
        </p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Moving Average Grade A" description="n=3/5/7 ditawarkan hanya jika data cukup (minimal n+1 periode).">
          <MovingAverageTable result={forecast.gradeA} />
        </Card>
        <Card title="Moving Average Grade B" description="n=3/5/7 ditawarkan hanya jika data cukup (minimal n+1 periode).">
          <MovingAverageTable result={forecast.gradeB} />
        </Card>
      </div>

      <Card title="Tentang metode" className="mt-6">
        <ul className="text-sm text-muted space-y-1 list-disc pl-5">
          <li>Periode tanpa penjualan dihitung sebagai 0 (tidak dilewati), agar Moving Average tidak bias.</li>
          <li>Awal minggu = Senin (ISO). Konversi kebutuhan ke green bean: kg green bean = kg bubuk ÷ rasio (rendemen sangrai); Grade B hanya (1 − porsi jagung) bagian yang kopi.</li>
          <li>Estimasi kebutuhan = Moving Average n=5 jika data cukup; jika tidak, n terkecil yang cukup; jika tidak ada, rata-rata seri.</li>
          <li>Semua rasio dan ambang adalah ASUMSI, perlu konfirmasi pemilik usaha.</li>
          <li>MAPE mengabaikan titik pertama SES (F(1)=A(1), error pasti 0) agar akurasi tidak tampak lebih baik dari kenyataan.</li>
        </ul>
      </Card>
    </div>
  );
}

function MovingAverageTable({ result }: { result: { series: number[]; movingAverages: Array<{ n: number; value: number | null; enoughData: boolean }>; powdersalesCount: number } }) {
  if (result.series.length === 0) {
    return <NotEnoughData>Data belum cukup untuk peramalan permintaan.</NotEnoughData>;
  }
  return (
    <div>
      <p className="text-xs text-muted mb-2">
        {result.series.length} periode (minggu) · {result.powdersalesCount} transaksi penjualan
      </p>
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="border-b border-line-strong">
            <th className="py-2 pr-4 text-left text-xs font-medium text-muted">n</th>
            <th className="py-2 pr-4 text-right text-xs font-medium text-muted">MA (kg/minggu)</th>
            <th className="py-2 text-left text-xs font-medium text-muted">Status</th>
          </tr>
        </thead>
        <tbody>
          {result.movingAverages.map((m) => (
            <tr key={m.n} className="border-b border-line last:border-b-0">
              <td className="py-2 pr-4 tnum">{m.n}</td>
              <td className="py-2 pr-4 text-right tnum">
                {m.enoughData && m.value !== null ? formatKg(m.value) : '—'}
              </td>
              <td className="py-2 text-muted text-xs">
                {m.enoughData ? 'Tersedia' : 'Data belum cukup (minimal ' + (m.n + 1) + ' periode)'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-faint mt-2">Seri mingguan: {result.series.map((v) => v.toFixed(1)).join(', ')}</p>
    </div>
  );
}