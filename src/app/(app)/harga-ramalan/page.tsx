import {
  PageHeader,
  Card,
  ActionResult,
  Field,
  inputCls,
  selectCls,
  btnPrimary,
  NotEnoughData,
  Notice
} from '@/components/ui';
import { formatRupiah, formatNumber, formatDateWIB, wibDateKey } from '@/lib/format';
import { getSettings } from '@/lib/services/movements';
import { listPrices } from '@/lib/services/prices';
import { listWeather } from '@/lib/services/weather';
import { computePriceForecast } from '@/lib/services/forecast';
import { upsertPriceAction, importPriceCsvAction, upsertWeatherAction } from './actions';
import { PriceChart } from './chart';

// Halaman membaca data & pesan hasil aksi, jadi dirender per-request
export const instant = false;

export default async function HargaRamalanPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const sp = await searchParams;
  const [settings, prices, weather, forecast] = await Promise.all([
    getSettings(),
    listPrices(),
    listWeather(),
    computePriceForecast()
  ]);

  const usdToIdrRate = Number(settings.usd_to_idr_rate);
  const alpha = Number(settings.ses_alpha) > 0 ? Number(settings.ses_alpha) : 0.3;
  const trendThreshold = Number(settings.trend_threshold_pct) >= 0 ? Number(settings.trend_threshold_pct) : 2.0;
  const minMargin = Number(settings.min_margin_pct) >= 0 ? Number(settings.min_margin_pct) : 5.0;
  const today = wibDateKey(new Date());

  const trendLabel =
    forecast.trend === 'NAIK' ? 'Naik' : forecast.trend === 'TURUN' ? 'Turun' : 'Stabil';
  const riskLabel =
    forecast.marginRisk.status === 'AMAN'
      ? 'Aman'
      : forecast.marginRisk.status === 'WASPADA'
        ? 'Waspada'
        : 'Bahaya';

  return (
    <div className="w-full max-w-[1800px] px-6 lg:px-8 py-8">
      <PageHeader
        title="Harga & Ramalan Harga"
        description="Catat harga acuan Robusta harian dan lihat ramalan tren. Ramalan adalah indikasi tren, bukan kepastian."
      />
      <ActionResult sp={sp} />

      {forecast.kursMissing && (
        <Notice tone="error">
          Kurs USD→IDR belum diatur. Harga dalam USD/ton tidak dapat dikonversi; isi kurs di Pengaturan.
        </Notice>
      )}

      <div className="grid gap-6 lg:grid-cols-[360px_1fr] items-start">
        {/* Form manual */}
        <div className="space-y-6">
          <Card title="Input harga manual">
            <form action={upsertPriceAction} className="space-y-3">
              <Field label="Tanggal" htmlFor="pr-date">
                <input id="pr-date" name="date" type="date" defaultValue={today} required className={inputCls} />
              </Field>
              <Field label="Harga" htmlFor="pr-price">
                <input
                  id="pr-price"
                  name="priceOriginal"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="48000"
                  required
                  className={inputCls}
                />
              </Field>
              <Field label="Satuan" htmlFor="pr-unit">
                <select id="pr-unit" name="unitOriginal" defaultValue="RP_KG" className={selectCls}>
                  <option value="RP_KG">Rp/kg</option>
                  <option value="USD_TON">USD/ton</option>
                </select>
              </Field>
              <button type="submit" className={`${btnPrimary} w-full`}>
                Simpan harga
              </button>
            </form>
          </Card>

          <Card title="Upload CSV harga" description="Header: date,price (opsional: unit). Format tanggal YYYY-MM-DD atau DD/MM/YYYY. Desimal titik atau koma.">
            <form action={importPriceCsvAction} className="space-y-3">
              <Field label="File CSV" htmlFor="pr-file">
                <input
                  id="pr-file"
                  name="file"
                  type="file"
                  accept=".csv,text/csv"
                  required
                  className="block w-full text-sm file:mr-3 file:h-10 file:px-4 file:rounded-md file:border file:border-line-strong file:bg-surface file:text-sm file:text-ink"
                />
              </Field>
              <button type="submit" className={btnPrimary}>
                Import
              </button>
            </form>
          </Card>

          <Card title="Catatan cuaca/musim (konteks)">
            <form action={upsertWeatherAction} className="space-y-3">
              <Field label="Tanggal" htmlFor="w-date">
                <input id="w-date" name="date" type="date" defaultValue={today} required className={inputCls} />
              </Field>
              <Field label="Kondisi" htmlFor="w-weather">
                <input id="w-weather" name="weather" type="text" placeholder="Cerah / Hujan / Mendung" required className={inputCls} />
              </Field>
              <Field label="Catatan" htmlFor="w-note">
                <input id="w-note" name="note" type="text" placeholder="Opsional" className={inputCls} />
              </Field>
              <button type="submit" className={btnPrimary}>
                Simpan catatan
              </button>
            </form>
          </Card>
        </div>

        {/* Hasil ramalan */}
        <div className="space-y-6">
          {!forecast.enoughData ? (
            <NotEnoughData>
              Data belum cukup — minimal 10 titik harga acuan diperlukan untuk ramalan (saat ini {forecast.prices.length} titik).
            </NotEnoughData>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-3">
                <Card title="Harga terkini">
                  <p className="text-xl font-semibold tnum">{formatRupiah(forecast.prices[forecast.prices.length - 1].pricePerKg)}/kg</p>
                  <p className="text-xs text-muted mt-1">SES α = {alpha}</p>
                </Card>
                <Card title="Ramalan SES (konstan)">
                  <p className="text-xl font-semibold tnum">{formatRupiah(forecast.ses.nextForecast)}/kg</p>
                  <p className="text-xs text-muted mt-1">
                    {forecast.ses.mape === null ? 'Data belum cukup' : `MAPE ${formatNumber(forecast.ses.mape, 2)}%`}
                  </p>
                </Card>
                <Card title="Ramalan Naive">
                  <p className="text-xl font-semibold tnum">{formatRupiah(forecast.naive.nextForecast)}/kg</p>
                  <p className="text-xs text-muted mt-1">
                    {forecast.naive.mape === null ? 'Data belum cukup' : `MAPE ${formatNumber(forecast.naive.mape, 2)}%`}
                  </p>
                </Card>
              </div>

              <p className="text-xs text-faint">
                MAPE SES &amp; Naive dihitung dari {forecast.ses.pointCount} titik
                {forecast.prices.length > 0
                  ? ` (${formatDateWIB(forecast.prices[1]?.date ?? forecast.prices[0].date)} – ${formatDateWIB(forecast.prices[forecast.prices.length - 1].date)})`
                  : ''}, titik pertama dikeluarkan untuk keduanya.
              </p>

              <Card title="Tren & risiko margin">
                <div className="grid gap-3 sm:grid-cols-2 text-sm">
                  <div>
                    <p className="text-muted text-xs">Tren</p>
                    <p className="font-semibold">{trendLabel} (ambang {trendThreshold}%)</p>
                  </div>
                  <div>
                    <p className="text-muted text-xs">Risiko margin</p>
                    <p className="font-semibold">
                      {riskLabel} · potensi {formatRupiah(forecast.marginRisk.potentialProfit)}/kg ({formatNumber(forecast.marginRisk.potentialProfitPct, 1)}%)
                    </p>
                  </div>
                  <div>
                    <p className="text-muted text-xs">Harga beli rata-rata tertimbang (green bean)</p>
                    <p className="font-semibold tnum">{formatRupiah(forecast.hpp)}/kg</p>
                  </div>
                  <div>
                    <p className="text-muted text-xs">Margin minimum (ASUMSI)</p>
                    <p className="font-semibold">{minMargin}%</p>
                  </div>
                </div>
                <p className="text-xs text-faint mt-3">
                  Ramalan horizon 30/60/90 hari dari SES bernilai konstan (satu langkah ke depan diulang). Ini indikasi tren, bukan kepastian.
                </p>
              </Card>

              <Card title="Grafik aktual vs ramalan">
                <PriceChart
                  prices={forecast.prices}
                  sesForecasts={forecast.ses.forecasts}
                  naiveForecasts={forecast.naive.forecasts}
                  weather={weather}
                />
              </Card>
            </>
          )}

          <Card title="Riwayat harga acuan">
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-line-strong">
                    <th className="py-2 pr-4 text-left text-xs font-medium text-muted">Tanggal</th>
                    <th className="py-2 pr-4 text-right text-xs font-medium text-muted">Harga asli</th>
                    <th className="py-2 pr-4 text-left text-xs font-medium text-muted">Satuan</th>
                    <th className="py-2 pr-4 text-right text-xs font-medium text-muted">Rp/kg</th>
                    <th className="py-2 text-left text-xs font-medium text-muted">Sumber</th>
                  </tr>
                </thead>
                <tbody>
                  {prices.slice(-15).reverse().map((p) => (
                    <tr key={p.id} className="border-b border-line last:border-b-0">
                      <td className="py-2 pr-4">{formatDateWIB(p.date)}</td>
                      <td className="py-2 pr-4 text-right tnum">{formatNumber(p.priceOriginal, 2)}</td>
                      <td className="py-2 pr-4">{p.unitOriginal === 'RP_KG' ? 'Rp/kg' : 'USD/ton'}</td>
                      <td className="py-2 pr-4 text-right tnum">{formatRupiah(p.pricePerKg)}</td>
                      <td className="py-2 text-muted">{p.source}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}