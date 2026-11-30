'use server';

import { requireRole } from '@/lib/auth';
import { listPrices } from '@/lib/services/prices';
import { runCalibration, applyCalibration, overrideParameter } from '@/lib/services/calibration';
import { fail, runSave, zodMessage } from '@/lib/actionResult';
import { z } from 'zod';

const PATH = '/akurasi';

export async function calibrateAction(formData: FormData): Promise<void> {
  await requireRole('OWNER');
  const method = String(formData.get('method') ?? 'SES') as 'SES' | 'MA';
  if (method !== 'SES' && method !== 'MA') fail(PATH, 'Metode tidak valid.');
  const prices = await listPrices();
  const series = prices.map((p) => p.pricePerKg);
  const user = await requireRole('OWNER');
  await runSave(PATH, () => runCalibration(method, series, user.id).then(() => {}), 'Kalibrasi selesai. Tekan "Terapkan" untuk mengaktifkan parameter terbaik.');
}

export async function applyCalibrationAction(formData: FormData): Promise<void> {
  await requireRole('OWNER');
  const method = String(formData.get('method') ?? 'SES') as 'SES' | 'MA';
  const parameter = String(formData.get('parameter') ?? '');
  if (!parameter) fail(PATH, 'Parameter tidak valid.');
  const user = await requireRole('OWNER');
  await runSave(PATH, () => applyCalibration(method, parameter, user.id), 'Parameter diterapkan.');
}

export async function overrideAction(formData: FormData): Promise<void> {
  await requireRole('OWNER');
  const schema = z.object({
    method: z.enum(['SES', 'MA']),
    value: z.coerce.number()
  });
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) fail(PATH, 'Input tidak valid.');
  const user = await requireRole('OWNER');
  await runSave(PATH, () => overrideParameter(parsed.data.method, parsed.data.value, user.id), 'Parameter di-override.');
}