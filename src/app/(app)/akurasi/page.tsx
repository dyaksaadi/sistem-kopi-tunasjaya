import {
  PageHeader,
  Card,
  ActionResult,
  Field,
  inputCls,
  selectCls,
  btnPrimary,
  NotEnoughData
} from '@/components/ui';
import { formatNumber } from '@/lib/format';
import { requireRole } from '@/lib/auth';
import { forbidden } from 'next/navigation';
import { getSettings } from '@/lib/services/movements';
import { listPrices } from '@/lib/services/prices';
import { computePriceForecast } from '@/lib/services/forecast';
import { listCalibrationHistory } from '@/lib/services/calibration';
import { gridSearchSES, gridSearchMA } from '@/lib/forecast/formulas';
import { mapeLabel } from '@/lib/forecast/formulas';
import { calibrateAction, applyCalibrationAction, overrideAction } from './actions';

export const instant = false;

export default async function AkurasiPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  // Peran diperiksa SEBELUM query data atau render komponen berdata
  try {
    await requireRole('OWNER');
  } catch {
    forbidden();
  }
  const sp = await searchParams;
  const [settings, prices, forecast, history] = await Promise.all([
    getSettings(),
    listPrices(),
    computePriceForecast(),
    listCalibrationHistory()
  ]);

  const series = prices.map((p) => p.pricePerKg);
  const enough = series.length >= 10;
  const sesGrid = enough ? gridSearchSES(series) : null;
  const maGrid = enough ? gridSearchMA(series) : null;

  const sesLabel = mapeLabel(forecast.ses.mape);
  const naiveLabel = mapeLabel(forecast.naive.mape);

  return (
    <div className="w-full max-w-[1800px] px-6 lg:px-8 py-8">
      <PageHeader
        title="Akurasi & Kalibrasi"
        description="MAPE otomatis untuk SES, Naive, dan Moving Average. Kalibrasi ulang mencari parameter dengan MAPE terkecil."
      />
      <ActionResult sp={sp} />

      <Card title="MAPE aktif (harga)" className="mb-6">
        <div className="grid gap-3 sm:grid-cols-2 text-sm">
          <div>
            <p className="text-muted text-xs">SES (α aktif)</p>
            <p className="font-semibold">
              {forecast.ses.mape === null ? 'Data belum cukup' : `${formatNumber(forecast.ses.mape, 2)}% — ${mapeLabel(forecast.ses.mape)}`}
            </p>
            <p className="text-xs text-faint">dihitung dari {forecast.ses.pointCount} titik</p>
          </div>
          <div>
            <p className="text-muted text-xs">Naive</p>
            <p className="font-semibold">
              {forecast.naive.mape === null ? 'Data belum cukup' : `${formatNumber(forecast.naive.mape, 2)}% — ${mapeLabel(forecast.naive.mape)}`}
            </p>
            <p className="text-xs text-faint">dihitung dari {forecast.naive.pointCount} titik</p>
          </div>
        </div>
        {(forecast.ses.mape !== null && forecast.ses.mape > 10) || (forecast.ses.mape !== null && forecast.ses.mape > 20) ? (
          <p className="text-sm text-warn-ink bg-warn-bg border border-warn-line rounded-md px-3 py-2 mt-3">
            Peringatan: MAPE aktif {forecast.ses.mape! > 20 ? '> 20%' : '> 10%'} — model perlu disesuaikan.
          </p>
        ) : null}
      </Card>

      {!enough ? (
        <NotEnoughData>Data belum cukup — minimal 10 titik harga untuk kalibrasi.</NotEnoughData>
      ) : (
        <>
          <Card title="Kalibrasi ulang SES (α = 0,1 … 0,9)" className="mb-6">
            <form action={calibrateAction} className="mb-3">
              <input type="hidden" name="method" value="SES" />
              <button type="submit" className={btnPrimary}>Kalibrasi ulang (SES)</button>
            </form>
            {sesGrid && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-line-strong">
                      <th className="py-2 pr-4 text-left text-xs font-medium text-muted">α</th>
                      <th className="py-2 pr-4 text-right text-xs font-medium text-muted">MAPE</th>
                      <th className="py-2 text-left text-xs font-medium text-muted">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sesGrid.allResults.map((r) => (
                      <tr key={r.parameter} className="border-b border-line last:border-b-0">
                        <td className="py-2 pr-4 tnum">{r.parameter}</td>
                        <td className="py-2 pr-4 text-right tnum">{formatNumber(r.mape, 2)}%</td>
                        <td className="py-2 text-muted text-xs">
                          {r.parameter === sesGrid.allResults.reduce((b, c) => (c.mape < b.mape ? c : b)).parameter ? 'Terbaik' : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {sesGrid && (
              <form action={applyCalibrationAction} className="mt-3 flex gap-2">
                <input type="hidden" name="method" value="SES" />
                <input type="hidden" name="parameter" value={sesGrid.allResults.reduce((b, c) => (c.mape < b.mape ? c : b)).parameter} />
                <button type="submit" className={btnPrimary}>Terapkan parameter ini (SES)</button>
              </form>
            )}
          </Card>

          <Card title="Kalibrasi ulang Moving Average (n = 3, 5, 7)" className="mb-6">
            <form action={calibrateAction} className="mb-3">
              <input type="hidden" name="method" value="MA" />
              <button type="submit" className={btnPrimary}>Kalibrasi ulang (MA)</button>
            </form>
            {maGrid && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-line-strong">
                      <th className="py-2 pr-4 text-left text-xs font-medium text-muted">n</th>
                      <th className="py-2 pr-4 text-right text-xs font-medium text-muted">MAPE</th>
                      <th className="py-2 text-left text-xs font-medium text-muted">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {maGrid.allResults.map((r) => (
                      <tr key={r.parameter} className="border-b border-line last:border-b-0">
                        <td className="py-2 pr-4 tnum">{r.parameter}</td>
                        <td className="py-2 pr-4 text-right tnum">{formatNumber(r.mape, 2)}%</td>
                        <td className="py-2 text-muted text-xs">
                          {r.parameter === maGrid.allResults.reduce((b, c) => (c.mape < b.mape ? c : b)).parameter ? 'Terbaik' : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {maGrid && (
              <form action={applyCalibrationAction} className="mt-3 flex gap-2">
                <input type="hidden" name="method" value="MA" />
                <input type="hidden" name="parameter" value={maGrid.allResults.reduce((b, c) => (c.mape < b.mape ? c : b)).parameter} />
                <button type="submit" className={btnPrimary}>Terapkan parameter ini (MA)</button>
              </form>
            )}
            <p className="text-xs text-faint mt-3">
              n yang datanya kurang dari n+1 periode dilewati dan diberi keterangan "data belum cukup". Grade A dan B dikalibrasi terpisah (saat ini kalibrasi harga).
            </p>
          </Card>

          <Card title="Override manual parameter" className="mb-6">
            <form action={overrideAction} className="flex flex-wrap gap-3 items-end">
              <Field label="Metode" htmlFor="ov-method">
                <select id="ov-method" name="method" className={selectCls}>
                  <option value="SES">SES</option>
                  <option value="MA">MA</option>
                </select>
              </Field>
              <Field label="Nilai (α 0–1 atau n 3/5/7)" htmlFor="ov-value">
                <input id="ov-value" name="value" type="number" step="0.01" className={inputCls} />
              </Field>
              <button type="submit" className={btnPrimary}>Override</button>
            </form>
          </Card>
        </>
      )}

      <Card title="Riwayat kalibrasi" className="mt-6">
        {history.length === 0 ? (
          <NotEnoughData>Belum ada riwayat kalibrasi.</NotEnoughData>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-line-strong">
                  <th className="py-2 pr-4 text-left text-xs font-medium text-muted">Tanggal</th>
                  <th className="py-2 pr-4 text-left text-xs font-medium text-muted">Metode</th>
                  <th className="py-2 pr-4 text-left text-xs font-medium text-muted">Parameter</th>
                  <th className="py-2 pr-4 text-right text-xs font-medium text-muted">MAPE</th>
                  <th className="py-2 text-left text-xs font-medium text-muted">Diterapkan</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id} className="border-b border-line last:border-b-0">
                    <td className="py-2 pr-4">{new Date(h.date).toLocaleDateString('id-ID')}</td>
                    <td className="py-2 pr-4">{h.modelType}</td>
                    <td className="py-2 pr-4">{h.parameters}</td>
                    <td className="py-2 pr-4 text-right tnum">{formatNumber(h.mape, 2)}%</td>
                    <td className="py-2">{h.applied ? 'Ya' : 'Tidak'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Tentang metode" className="mt-6">
        <ul className="text-sm text-muted space-y-1 list-disc pl-5">
          <li>Parameter dipilih dan dinilai dengan data yang sama, sehingga MAPE cenderung lebih optimis dari kenyataan ke depan.</li>
          <li>Seri (MAPE sama): pilih α atau n yang lebih kecil.</li>
          <li>MAPE mengabaikan titik pertama SES (F(1)=A(1)) agar akurasi tidak tampak lebih baik dari kenyataan.</li>
          <li>MAPE null = "Data belum cukup", tanpa label dan tanpa lampu hijau.</li>
        </ul>
      </Card>
    </div>
  );
}