// FR-2.1: Catatan cuaca/musim harian (konteks grafik, tidak masuk rumus).
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { parseDateInput } from '@/lib/format';

export const weatherSchema = z.object({
  date: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/, 'Tanggal wajib diisi (YYYY-MM-DD)'),
  weather: z.string().min(1, 'Kondisi cuaca wajib diisi').max(50, 'Maksimal 50 karakter'),
  note: z.string().max(500, 'Catatan maksimal 500 karakter')
});

export type WeatherInput = z.infer<typeof weatherSchema>;

export interface WeatherView {
  id: string;
  date: Date;
  weather: string;
  note: string;
}

export async function listWeather(): Promise<WeatherView[]> {
  const rows = await prisma.dailyNote.findMany({ orderBy: { date: 'asc' } });
  return rows.map((r) => ({ id: r.id, date: r.date, weather: r.weather, note: r.note }));
}

export async function upsertWeather(input: WeatherInput): Promise<void> {
  const date = parseDateInput(input.date);
  await prisma.dailyNote.upsert({
    where: { date },
    update: { weather: input.weather.trim(), note: input.note.trim() },
    create: { date, weather: input.weather.trim(), note: input.note.trim() }
  });
}