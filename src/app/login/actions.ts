'use server';

import { redirect } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { verifyPassword, createSession } from '@/lib/auth';

export type LoginState = { error?: string };

/**
 * FR-2 (Peran Pengguna): login username + password, session cookie.
 * Setelah login: Owner -> /dashboard, Admin -> /pembelian (halaman input).
 */
export async function loginAction(_prev: LoginState | null, formData: FormData): Promise<LoginState> {
  const username = String(formData.get('username') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  if (!username || !password) {
    return { error: 'Username dan password wajib diisi.' };
  }

  const user = await prisma.user.findUnique({ where: { username } });
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return { error: 'Username atau password salah.' };
  }

  await createSession(user.id);
  redirect(user.role === 'OWNER' ? '/dashboard' : '/pembelian');
}
