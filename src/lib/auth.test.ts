import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock prisma and cookies
vi.mock('@/lib/prisma', () => ({
  prisma: {
    session: { findUnique: vi.fn(), deleteMany: vi.fn() },
    user: { findUnique: vi.fn() }
  }
}));

vi.mock('next/headers', () => ({
  cookies: vi.fn()
}));

import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
import { getSessionUser, requireSession, requireRole } from './auth';

describe('Otorisasi: requireSession / requireRole', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requireSession tanpa sesi -> ditolak (UNAUTHORIZED)', async () => {
    (cookies as any).mockReturnValue({ get: () => undefined });
    await expect(requireSession()).rejects.toThrow('UNAUTHORIZED');
  });

  it('requireRole(OWNER) dengan sesi Admin -> ditolak (FORBIDDEN)', async () => {
    (cookies as any).mockReturnValue({ get: () => ({ value: 'tok' }) });
    (prisma.session.findUnique as any).mockResolvedValue({
      token: 'tok',
      expiresAt: new Date(Date.now() + 100000),
      user: { id: 'u1', username: 'admin', role: 'ADMIN' }
    });
    await expect(requireRole('OWNER')).rejects.toThrow('FORBIDDEN');
  });

  it('requireRole(OWNER) dengan sesi Owner -> lolos', async () => {
    (cookies as any).mockReturnValue({ get: () => ({ value: 'tok' }) });
    (prisma.session.findUnique as any).mockResolvedValue({
      token: 'tok',
      expiresAt: new Date(Date.now() + 100000),
      user: { id: 'u2', username: 'owner', role: 'OWNER' }
    });
    const u = await requireRole('OWNER');
    expect(u.role).toBe('OWNER');
  });

  it('requireRole(ADMIN) dengan sesi Admin -> lolos', async () => {
    (cookies as any).mockReturnValue({ get: () => ({ value: 'tok' }) });
    (prisma.session.findUnique as any).mockResolvedValue({
      token: 'tok',
      expiresAt: new Date(Date.now() + 100000),
      user: { id: 'u1', username: 'admin', role: 'ADMIN' }
    });
    const u = await requireRole('ADMIN');
    expect(u.role).toBe('ADMIN');
  });

  it('sesi kedaluwarsa -> ditolak', async () => {
    (cookies as any).mockReturnValue({ get: () => ({ value: 'tok' }) });
    (prisma.session.findUnique as any).mockResolvedValue({
      token: 'tok',
      expiresAt: new Date(Date.now() - 100000),
      user: { id: 'u1', username: 'admin', role: 'ADMIN' }
    });
    await expect(requireSession()).rejects.toThrow('UNAUTHORIZED');
  });
});

describe('Otorisasi: static guard check (semua actions.ts & route.ts)', () => {
  it('setiap server action/route memanggil requireSession/requireRole/getSessionUser (kecuali loginAction allowlist)', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const root = path.resolve(process.cwd(), 'src/app');
    const files: string[] = [];
    function walk(dir: string) {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) walk(full);
        else if (e.name === 'actions.ts' || e.name === 'route.ts') files.push(full);
      }
    }
    walk(root);

    const allowlist = new Set(['src/app/login/actions.ts']);
    const violations: string[] = [];
    for (const f of files) {
      const rel = path.relative(process.cwd(), f).replace(/\\/g, '/');
      if (allowlist.has(rel)) continue;
      const content = fs.readFileSync(f, 'utf8');
      // find exported functions
      const fnRegex = /export\s+(async\s+)?function\s+(\w+)/g;
      let m;
      while ((m = fnRegex.exec(content)) !== null) {
        const fnName = m[2];
        // find the function body start
        const idx = m.index;
        const body = content.slice(idx);
        // check that within first ~200 chars after '{' there's a guard call
        const openBrace = body.indexOf('{');
        const head = body.slice(openBrace, openBrace + 250);
        const hasGuard = /requireSession|requireRole|getSessionUser/.test(head);
        if (!hasGuard) violations.push(`${rel}: ${fnName}`);
      }
    }
    if (violations.length > 0) {
      throw new Error('Action/route tanpa guard:\\n' + violations.join('\\n'));
    }
  });
});