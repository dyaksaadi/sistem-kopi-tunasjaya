'use client';

// FR-1.1: form transaksi Proses dengan pratinjau susut kg & % otomatis
// (angka final dihitung ulang di server saat menyimpan).
import { useState } from 'react';
import { Field, inputCls, selectCls, btnPrimary } from '@/components/ui';
import { formatKg, formatNumber, formatRupiah } from '@/lib/format';

interface Props {
  action: (formData: FormData) => Promise<void>;
  today: string;
  available: Array<{ stage: 'WET' | 'DRYING'; qtyKg: number; avgCostPerKg: number }>;
}

export function ProcessForm({ action, today, available }: Props) {
  const [fromStage, setFromStage] = useState<'WET' | 'DRYING'>('WET');
  const [inputKg, setInputKg] = useState('');
  const [outputKg, setOutputKg] = useState('');

  const current = available.find((a) => a.stage === fromStage);
  const qtyKg = Number(inputKg) || 0;
  const outKg = Number(outputKg) || 0;
  const shrinkKg = qtyKg > 0 ? Math.max(0, qtyKg - outKg) : 0;
  const shrinkPct = qtyKg > 0 ? (shrinkKg / qtyKg) * 100 : 0;
  const avgCost = current ? current.avgCostPerKg : 0;
  const newCost = outKg > 0 ? (qtyKg * avgCost) / outKg : 0;
  const stock = current ? current.qtyKg : 0;

  const outputInvalid = qtyKg > 0 && outKg > qtyKg;
  const stockInsufficient = qtyKg > stock;
  const canSubmit = qtyKg > 0 && outKg > 0 && !outputInvalid && !stockInsufficient;

  const toStage = fromStage === 'WET' ? 'DRYING' : 'GREEN_BEAN';

  return (
    <form action={action} className="space-y-3">
      <Field label="Tanggal" htmlFor="date">
        <input id="date" name="date" type="date" defaultValue={today} required className={inputCls} />
      </Field>

      <Field
        label="Tahap asal"
        htmlFor="fromStage"
        hint={`Stok tersedia: ${formatKg(stock)} · rata-rata ${stock > 0 ? formatRupiah(avgCost) : '—'}/kg`}
      >
        <select
          id="fromStage"
          name="fromStage"
          value={fromStage}
          onChange={(e) => setFromStage(e.target.value as 'WET' | 'DRYING')}
          className={selectCls}
        >
          {available.map((a) => (
            <option key={a.stage} value={a.stage}>
              {a.stage === 'WET' ? 'Kopi Basah' : 'Kopi Jemur'}
            </option>
          ))}
        </select>
      </Field>

      <input type="hidden" name="toStage" value={toStage} />

      <div className="grid grid-cols-2 gap-3">
        <Field label="kg masuk" htmlFor="inputKg">
          <input
            id="inputKg"
            name="inputKg"
            type="number"
            step="0.001"
            min="0"
            required
            value={inputKg}
            onChange={(e) => setInputKg(e.target.value)}
            className={inputCls}
          />
        </Field>
        <Field label="kg keluar" htmlFor="outputKg">
          <input
            id="outputKg"
            name="outputKg"
            type="number"
            step="0.001"
            min="0"
            required
            value={outputKg}
            onChange={(e) => setOutputKg(e.target.value)}
            className={inputCls}
          />
        </Field>
      </div>

      <div className="border border-line rounded-md bg-app px-3 py-2 text-xs text-muted space-y-1">
        <div className="flex justify-between gap-3">
          <span>Tahap tujuan</span>
          <span className="text-ink">{toStage === 'DRYING' ? 'Kopi Jemur' : 'Green Bean'}</span>
        </div>
        <div className="flex justify-between gap-3">
          <span>Susut (otomatis)</span>
          <span className="tnum text-ink">
            {qtyKg > 0 ? `${formatNumber(shrinkKg, 3)} kg (${formatNumber(shrinkPct, 1)}%)` : '—'}
          </span>
        </div>
        <div className="flex justify-between gap-3">
          <span>Harga pokok baru</span>
          <span className="tnum text-ink">{outKg > 0 ? `${formatRupiah(newCost)}/kg` : '—'}</span>
        </div>
      </div>

      {outputInvalid && (
        <p role="alert" className="text-sm text-danger-ink bg-danger-bg border border-danger-line rounded-md px-3 py-2">
          kg keluar tidak boleh melebihi kg masuk.
        </p>
      )}
      {stockInsufficient && !outputInvalid && (
        <p role="alert" className="text-sm text-danger-ink bg-danger-bg border border-danger-line rounded-md px-3 py-2">
          Stok tahap asal tidak mencukupi (tersedia {formatKg(stock)}).
        </p>
      )}

      <button type="submit" disabled={!canSubmit} className={`${btnPrimary} w-full disabled:opacity-60`}>
        Simpan proses
      </button>
    </form>
  );
}
