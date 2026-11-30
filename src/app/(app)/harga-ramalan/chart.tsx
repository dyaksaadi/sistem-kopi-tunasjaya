'use client';

import { useMemo } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { formatDateWIB } from '@/lib/format';

export interface ChartPrice {
  date: Date;
  pricePerKg: number;
}

export function PriceChart({
  prices,
  sesForecasts,
  naiveForecasts,
  weather
}: {
  prices: ChartPrice[];
  sesForecasts: number[];
  naiveForecasts: number[];
  weather: Array<{ date: Date; weather: string; note: string }>;
}) {
  const data = useMemo(() => {
    return prices.map((p, i) => ({
      date: formatDateWIB(p.date),
      aktual: p.pricePerKg,
      ses: sesForecasts[i] ?? null,
      naive: naiveForecasts[i] ?? null
    }));
  }, [prices, sesForecasts, naiveForecasts]);

  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e1" />
          <XAxis dataKey="date" tick={{ fontSize: 11 }} interval="preserveStartEnd" />
          <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
          <Tooltip formatter={(v) => `Rp ${Math.round(Number(v)).toLocaleString('id-ID')}/kg`} />
          <Legend />
          <Line type="monotone" dataKey="aktual" stroke="#1f5f41" dot={false} name="Aktual" />
          <Line type="monotone" dataKey="ses" stroke="#92400e" dot={false} strokeDasharray="4 4" name="SES" />
          <Line type="monotone" dataKey="naive" stroke="#6b6b66" dot={false} strokeDasharray="2 2" name="Naive" />
        </LineChart>
      </ResponsiveContainer>
      {weather.length > 0 && (
        <p className="text-xs text-faint mt-2">
          Catatan cuaca/musim ({weather.length} hari) ditampilkan sebagai konteks, tidak masuk rumus.
        </p>
      )}
    </div>
  );
}