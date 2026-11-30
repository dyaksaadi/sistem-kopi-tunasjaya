'use server';

import { prisma } from '@/lib/prisma';
import { requireRole, requireSession } from '@/lib/auth';
import { exceptionMessage, fail, succeed } from '@/lib/actionResult';

const PATH = '/pengaturan';

/**
 * FR-1.3 — simpan Batas Minimum (reorder point) per item.
 * Hanya Owner (penjagaan role di server, bukan hanya menyembunyikan menu).
 * Tahap & bubuk: tabel StockLimit. Kemasan: kolom minLimit PackagingStock.
 * Kosongkan nilai untuk menghapus batas tahap/bubuk.
 */
export async function saveLimitsAction(formData: FormData): Promise<void> {
  try {
    await requireRole('OWNER');
  } catch {
    fail(PATH, 'Akses ditolak: halaman ini khusus Owner.');
  }

  let saved = 0;
  let failure: unknown = null;

  try {
    for (const [key, value] of formData.entries()) {
      if (typeof value !== 'string') continue;
      const raw = value.trim();

      if (key.startsWith('limit_')) {
        const itemKey = key.slice('limit_'.length);
        if (!itemKey) continue;
        if (raw === '') {
          await prisma.stockLimit.deleteMany({ where: { itemKey } });
          saved++;
          continue;
        }
        const minLimit = Number(raw);
        if (!Number.isFinite(minLimit) || minLimit < 0) {
          throw new Error('Batas minimum harus berupa angka ≥ 0.');
        }
        await prisma.stockLimit.upsert({
          where: { itemKey },
          update: { minLimit },
          create: { itemKey, minLimit }
        });
        saved++;
      } else if (key.startsWith('pack_')) {
        const id = key.slice('pack_'.length);
        if (!id) continue;
        const packaging = await prisma.packagingStock.findUnique({ where: { id } });
        if (!packaging) throw new Error('Kemasan tidak ditemukan.');
        const minLimit = raw === '' ? 0 : Number(raw);
        if (!Number.isFinite(minLimit) || minLimit < 0) {
          throw new Error('Batas minimum harus berupa angka ≥ 0.');
        }
        await prisma.packagingStock.update({ where: { id }, data: { minLimit } });
        saved++;
      }
    }
  } catch (error) {
    failure = error;
  }

  if (failure) fail(PATH, exceptionMessage(failure, 'Gagal menyimpan: '));
  succeed(PATH, `Batas minimum tersimpan (${saved} item).`);
}

export async function saveSettingsAction(formData: FormData): Promise<void> {
  try {
    await requireRole('OWNER');
  } catch {
    fail(PATH, 'Akses ditolak: halaman ini khusus Owner.');
  }

  const keys = [
    'ses_alpha',
    'trend_threshold_pct',
    'min_margin_pct',
    'bean_to_powder_ratio',
    'grade_b_corn_ratio',
    'usd_to_idr_rate',
    'ton_to_kg_factor'
  ];

  let saved = 0;
  let failure: unknown = null;
  try {
    for (const key of keys) {
      const raw = String(formData.get(key) ?? '').trim();
      if (raw === '') {
        // usd_to_idr_rate boleh kosong (kurs belum diatur)
        if (key === 'usd_to_idr_rate') {
          await prisma.setting.upsert({
            where: { key },
            update: { value: '' },
            create: { key, value: '' }
          });
          saved++;
          continue;
        }
        throw new Error(`Nilai ${key} tidak boleh kosong.`);
      }
      const n = Number(raw);
      if (!Number.isFinite(n) || n < 0) {
        throw new Error(`Nilai ${key} harus angka ≥ 0.`);
      }
      // validasi khusus
      if (key === 'ses_alpha' && (n <= 0 || n >= 1)) throw new Error('α harus antara 0 dan 1.');
      if (key === 'ton_to_kg_factor' && n <= 0) throw new Error('Faktor ton→kg harus > 0.');
      if (key === 'grade_b_corn_ratio' && n > 1) throw new Error('Porsi jagung harus 0–1 (0–100%).');

      await prisma.setting.upsert({
        where: { key },
        update: { value: raw },
        create: { key, value: raw }
      });
      saved++;
    }
  } catch (error) {
    failure = error;
  }

  if (failure) fail(PATH, exceptionMessage(failure, 'Gagal menyimpan: '));
  succeed(PATH, `Pengaturan tersimpan (${saved} nilai).`);
}
