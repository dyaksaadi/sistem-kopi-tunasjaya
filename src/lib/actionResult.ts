// Helper hasil aksi server: redirect membawa pesan ok/error agar halaman menampilkan
// umpan balik yang jelas tanpa state di klien.
import { redirect } from 'next/navigation';
import type { ZodError } from 'zod';

export function zodMessage(error: ZodError | undefined): string {
  if (!error) return 'Input tidak valid.';
  return error.issues.map((issue) => issue.message).join(' ');
}

export function fail(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}`);
}

export function succeed(path: string, message: string): never {
  redirect(`${path}?ok=${encodeURIComponent(message)}`);
}

export function exceptionMessage(error: unknown, prefix = ''): string {
  const message = error instanceof Error ? error.message : String(error);
  return `${prefix}${message}`;
}

/**
 * Jalankan penyimpanan lalu redirect dengan pesan.
 * `redirect` tidak boleh berada di dalam try/catch (NEXT_REDIRECT akan tertangkap),
 * jadi error disimpan dulu, baru diputuskan.
 */
export async function runSave(
  path: string,
  save: () => Promise<void>,
  successMessage: string
): Promise<never> {
  let failure: unknown = null;
  try {
    await save();
  } catch (error) {
    failure = error;
  }
  if (failure) fail(path, exceptionMessage(failure, 'Gagal menyimpan: '));
  succeed(path, successMessage);
}
