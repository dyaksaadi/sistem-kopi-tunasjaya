import { requireRole } from '@/lib/auth';
import { forbidden } from 'next/navigation';
import { PageHeader, Card, NotEnoughData, AlertPill } from '@/components/ui';
import { formatRupiah, formatNumber, formatKg } from '@/lib/format';
import { getSettings, getPackaging } from '@/lib/services/movements';
import { getStageBalances } from '@/lib/services/purchases';
import { getPowderStock } from '@/lib/services/powder';
import { getAlerts } from '@/lib/services/ledger';
import { computePriceForecast, computeDemandForecast } from '@/lib/services/forecast';
import { recommend } from '@/lib/forecast/recommendation';
import { mapeLabel } from '@/lib/forecast/formulas';
import { PriceChart } from '@/app/(app)/harga-ramalan/chart';

export const instant = false;

export default async function DashboardPage() {
  // Peran diperiksa SEBELUM query data atau render komponen berdata
  try {
    await requireRole('OWNER');
  } catch {
    forbidden();
  }

  const [settings, balances, powderStock, packaging, alerts, priceForecast, demandForecast] = await Promise.all([
    getSettings(),
    getStageBalances(),
    getPowderStock(),
    getPackaging(),
    getAlerts(),
    computePriceForecast(),
    computeDemandForecast('weekly', 8)
  ]);

  const trendLabel = priceForecast.trend === 'NAIK' ? 'Naik' : priceForecast.trend === 'TURUN' ? 'Turun' : 'Stabil';
  const riskLabel = priceForecast.marginRisk.status === 'AMAN' ? 'Aman' : priceForecast.marginRisk.status === 'WASPADA' ? 'Waspada' : 'Bahaya';
  const mapeVal = priceForecast.ses.mape;
  const rec = recommend(priceForecast.marginRisk.status, priceForecast.trend, mapeVal);

  const greenBeanStock = balances.find((b) => b.stage === 'GREEN_BEAN')?.qtyKg ?? 0;
  const wetStock = balances.find((b) => b.stage === 'WET')?.qtyKg ?? 0;
  const dryingStock = balances.find((b) => b.stage === 'DRYING')?.qtyKg ?? 0;
  const hpp = priceForecast.hpp;
  const currentPrice = priceForecast.prices.length ? priceForecast.prices[priceForecast.prices.length - 1].pricePerKg : 0;

  const stockAlerts = alerts.filter((a) => a.alert !== null);

  // Peringatan tambahan (PRD FR-3.4): risiko margin, MAPE aktif, potensi stockout bubuk
  type Alert = { key: string; label: string; qty: number | null; minLimit: number | null; level: 'AMBER' | 'RED'; kind: string };
  const extraAlerts: Alert[] = [];
  if (priceForecast.marginRisk.status === 'BAHAYA') extraAlerts.push({ key: 'margin', label: 'Risiko margin', qty: null, minLimit: null, level: 'RED', kind: 'Risiko margin Bahaya' });
  else if (priceForecast.marginRisk.status === 'WASPADA') extraAlerts.push({ key: 'margin', label: 'Risiko margin', qty: null, minLimit: null, level: 'AMBER', kind: 'Risiko margin Waspada' });
  if (mapeVal !== null && mapeVal > 20) extraAlerts.push({ key: 'mape20', label: 'MAPE aktif', qty: mapeVal, minLimit: 20, level: 'RED', kind: 'MAPE > 20% model perlu disesuaikan' });
  else if (mapeVal !== null && mapeVal > 10) extraAlerts.push({ key: 'mape10', label: 'MAPE aktif', qty: mapeVal, minLimit: 10, level: 'AMBER', kind: 'MAPE > 10% peringatan kuning' });
  if (demandForecast.gradeA.stockoutRisk) extraAlerts.push({ key: 'soA', label: 'Kopi Ndeso Grade A', qty: powderStock.balances.GRADE_A, minLimit: null, level: 'RED', kind: 'Potensi stockout bubuk Grade A' });
  if (demandForecast.gradeB.stockoutRisk) extraAlerts.push({ key: 'soB', label: 'Kopi Ndeso Grade B', qty: powderStock.balances.GRADE_B, minLimit: null, level: 'RED', kind: 'Potensi stockout bubuk Grade B' });

  const activeAlerts = [
    ...stockAlerts.map((a) => ({ key: a.itemKey, label: a.label, qty: a.qty, minLimit: a.minLimit, level: a.alert!, kind: 'Stok di bawah batas minimum' })),
    ...extraAlerts
  ];

  return (
    <div className="w-full max-w-[1800px] px-6 lg:px-8 py-8">
      <PageHeader title="Dashboard" description="Angka ringkas, grafik, peringatan, dan rekomendasi berbasis aturan. Keputusan akhir tetap di tangan pemilik usaha." />

      {/* Baris angka ringkas — grid responsif auto-fit, lebar min kartu ±200px */}
      <div className="grid gap-3 mb-6 [grid-template-columns:repeat(auto-fit,minmax(200px,1fr))]">
        <Card title="Kopi basah (WET)"><p className="text-xl font-semibold tnum">{formatKg(wetStock)}</p></Card>
        <Card title="Kopi jemur (DRYING)"><p className="text-xl font-semibold tnum">{formatKg(dryingStock)}</p></Card>
        <Card title="Green Bean siap kirim"><p className="text-xl font-semibold tnum">{formatKg(greenBeanStock)}</p><p className="text-xs text-muted mt-1">Harga beli rata-rata: {hpp > 0 ? `${formatRupiah(hpp)}/kg` : 'Data belum cukup'}</p></Card>
        <Card title="Kopi Ndeso Grade A"><p className="text-xl font-semibold tnum">{formatKg(powderStock.balances.GRADE_A)}</p></Card>
        <Card title="Kopi Ndeso Grade B"><p className="text-xl font-semibold tnum">{formatKg(powderStock.balances.GRADE_B)}</p></Card>
        <Card title="Stok kemasan"><p className="text-xl font-semibold tnum">{packaging.reduce((a, b) => a + b.quantity, 0)} pcs</p></Card>
        <Card title="Harga acuan terkini"><p className="text-xl font-semibold tnum">{currentPrice > 0 ? `${formatRupiah(currentPrice)}/kg` : 'Data belum cukup'}</p></Card>
        <Card title="Potensi untung/rugi">
          <p className="text-xl font-semibold tnum">{formatRupiah(priceForecast.marginRisk.potentialProfit)}/kg</p>
          <p className="text-xs text-muted mt-1">{formatNumber(priceForecast.marginRisk.potentialProfitPct, 1)}% · {riskLabel}</p>
        </Card>
        <Card title="Tren"><p className="text-xl font-semibold">{trendLabel}</p></Card>
        <Card title="Status risiko"><p className="text-xl font-semibold">{riskLabel}</p></Card>
        <Card title="MAPE aktif">
          <p className="text-xl font-semibold">{mapeVal === null ? 'Data belum cukup' : `${formatNumber(mapeVal, 2)}%`}</p>
          <p className="text-xs text-muted mt-1">{mapeVal === null ? '' : mapeLabel(mapeVal)}</p>
        </Card>
      </div>

      {/* Estimasi kebutuhan produksi */}
      <Card title="Estimasi kebutuhan produksi Kopi Ndeso (per minggu)" className="mb-6">
        <div className="grid gap-3 sm:grid-cols-2 text-sm">
          <div>
            <p className="text-muted text-xs">Grade A — kebutuhan bubuk</p>
            <p className="font-semibold tnum">{formatKg(demandForecast.gradeA.estimatedDemand)}</p>
            <p className="text-xs text-muted">Kebutuhan green bean: {formatKg(demandForecast.gradeA.greenBeanRequirement)}</p>
          </div>
          <div>
            <p className="text-muted text-xs">Grade B — kebutuhan bubuk</p>
            <p className="font-semibold tnum">{formatKg(demandForecast.gradeB.estimatedDemand)}</p>
            <p className="text-xs text-muted">Kebutuhan green bean: {formatKg(demandForecast.gradeB.greenBeanRequirement)}</p>
          </div>
        </div>
      </Card>

      {/* Grafik 2/3 + (Peringatan + Rekomendasi) 1/3 pada layar lebar; menumpuk di layar sempit */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Grafik harga aktual vs ramalan SES" description="Satuan Rp/kg. Horizon 30/60/90 hari dari SES bernilai konstan." className="lg:col-span-2">
          {priceForecast.enoughData ? (
            <PriceChart
              prices={priceForecast.prices}
              sesForecasts={priceForecast.ses.forecasts}
              naiveForecasts={priceForecast.naive.forecasts}
              weather={[]}
            />
          ) : (
            <NotEnoughData>Data belum cukup — minimal 10 titik harga.</NotEnoughData>
          )}
        </Card>

        <div className="flex flex-col gap-6 lg:col-span-1">
          <Card title="Peringatan aktif">
            {activeAlerts.length === 0 ? (
              <p className="text-sm text-muted">Tidak ada peringatan aktif.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-line-strong">
                      <th className="py-2 pr-4 text-left text-xs font-medium text-muted">Item</th>
                      <th className="py-2 pr-4 text-right text-xs font-medium text-muted">Saldo</th>
                      <th className="py-2 pr-4 text-right text-xs font-medium text-muted">Batas</th>
                      <th className="py-2 text-left text-xs font-medium text-muted">Peringatan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeAlerts.map((a) => (
                      <tr key={a.key} className="border-b border-line last:border-b-0">
                        <td className="py-2 pr-4">{a.label}<span className="block text-xs text-muted">{a.kind}</span></td>
                        <td className="py-2 pr-4 text-right tnum">{a.qty != null ? formatNumber(a.qty, 3) : '—'}</td>
                        <td className="py-2 pr-4 text-right tnum">{a.minLimit != null ? formatNumber(a.minLimit, 3) : '—'}</td>
                        <td className="py-2"><AlertPill level={a.level} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card title="Rekomendasi (berbasis aturan, bukan AI)">
            <p className="font-semibold mb-1">{rec.text}</p>
            <p className="text-sm text-muted mb-2">{rec.reason}</p>
            {rec.note && <p className="text-sm text-warn-ink bg-warn-bg border border-warn-line rounded-md px-3 py-2 mb-2">{rec.note}</p>}
            <p className="text-xs text-faint mt-3">Keputusan akhir tetap di tangan pemilik usaha.</p>
          </Card>
        </div>
      </div>
    </div>
  );
}