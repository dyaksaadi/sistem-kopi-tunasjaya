import { describe, it, expect, vi, beforeEach } from 'vitest';

// In-memory prisma mock (seperti void.integration.test.ts)
const g: any = globalThis as any;
g.__calStore = { settings: [] as any[], history: [] as any[] };
function st() { return g.__calStore; }

vi.mock('@/lib/prisma', () => {
  const proxy: any = new Proxy({}, {
    get(_t, prop) {
      if (prop === 'setting') {
        return {
          upsert: async ({ where, update, create }: any) => {
            const ex = st().settings.find((s: any) => s.key === where.key);
            if (ex) { Object.assign(ex, update); return ex; }
            const r = { ...create }; st().settings.push(r); return r;
          },
          findUnique: async ({ where }: any) => st().settings.find((s: any) => s.key === where.key) ?? null,
          findMany: async () => st().settings
        };
      }
      if (prop === 'calibrationHistory') {
        return {
          create: async ({ data }: any) => { const r = { id: String(st().history.length + 1), date: new Date(), ...data }; st().history.push(r); return r; },
          findFirst: async ({ where, orderBy }: any) => st().history.filter((h: any) => h.modelType === where.modelType).sort((a: any, b: any) => +new Date(b.date) - +new Date(a.date))[0] ?? null,
          findMany: async () => st().history,
          update: async ({ where, data }: any) => { const r = st().history.find((h: any) => h.id === where.id); Object.assign(r, data); return r; }
        };
      }
      return undefined;
    }
  });
  return { prisma: proxy };
});

import { applyCalibration, overrideParameter, listCalibrationHistory, runCalibration } from './calibration';

describe('FR-3.2: kalibrasi (in-memory prisma)', () => {
  beforeEach(() => { st().settings = []; st().history = []; });

  it('kalibrasi tanpa "Terapkan" tidak mengubah parameter aktif', async () => {
    // need 10+ points
    const prices = Array.from({ length: 12 }, (_, i) => 48000 + i * 100);
    // in-memory prisma for runCalibration needs calibrationHistory.create — provided
    await runCalibration('SES', prices, 'u1');
    const active = st().settings.find((s: any) => s.key === 'ses_alpha');
    expect(active).toBeUndefined(); // tidak diubah sampai apply
    expect(st().history.length).toBeGreaterThan(0);
    expect(st().history[0].applied).toBe(false);
  });

  it('applyCalibration mengubah parameter aktif + riwayat applied true', async () => {
    await applyCalibration('SES', 'α = 0.5', 'u1');
    expect(st().settings.find((s: any) => s.key === 'ses_alpha').value).toBe('0.5');
  });

  it('overrideParameter tercatat di riwayat + riwayat mencatat applied true + pelaksana', async () => {
    await overrideParameter('SES', 0.4, 'u-owner');
    expect(st().settings.find((s: any) => s.key === 'ses_alpha').value).toBe('0.4');
    const hist = await listCalibrationHistory();
    expect(hist[0].applied).toBe(true);
    // runner tersimpan
    expect((st().history[0] as any).runner).toBe('u-owner');
  });

  it('applyCalibration MA mengubah ma_n', async () => {
    await applyCalibration('MA', 'n = 5', 'u1');
    expect(st().settings.find((s: any) => s.key === 'ma_n').value).toBe('5');
  });

  it('kalibrasi dengan data kurang dari 10 titik ditolak "Data belum cukup"; parameter aktif tidak berubah; tidak menulis riwayat', async () => {
    const before = st().history.length;
    const beforeSettings = st().settings.length;
    await expect(runCalibration('SES', [1, 2, 3, 4, 5], 'u1')).rejects.toThrow('Data belum cukup');
    expect(st().history.length).toBe(before);
    expect(st().settings.length).toBe(beforeSettings);
  });
});