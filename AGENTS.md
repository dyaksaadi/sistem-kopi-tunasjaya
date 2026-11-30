# AGENTS.md

## Konvensi Proyek
- **Stack**: Next.js (App Router), TypeScript, Tailwind CSS, Prisma ORM + **PostgreSQL di Neon** (`DATABASE_URL` pooled untuk aplikasi, `DIRECT_URL` untuk migrate/seed, keduanya `sslmode=require`).
- **Tipe data**: uang & kuantitas kg = `Decimal`, tanggal = `DateTime` (UTC disimpan, WIB ditampilkan).
- **Migrasi**: selalu `prisma migrate`, jangan `prisma db push`.
- **Bahasa**: Indonesia (UI, pesan, komentar, dokumen). Format Rupiah `Rp 1.234.567`, tanggal Indonesia.
- **Arsitektur**: UI (`src/app/`) → server actions / API routes → service layer (`src/lib/services/`, `src/lib/forecast/`, `src/lib/inventory/`) → data layer (`src/lib/prisma.ts`).
- **Logika murni**: peramalan & weighted average di `src/lib/forecast/` dan `src/lib/inventory/` — fungsi murni, tanpa koneksi DB, wajib punya unit test.
- **Auth**: `requireRole('OWNER' | 'ADMIN')` dari `src/lib/auth.ts` dijalankan di server (bukan hanya menyembunyikan menu).
- **Kepatuhan PRD**: `docs/PRD.md` adalah kontrak; ID FR (FR-x.x) dikomentari di kode dan ditelusuri di `docs/TRACEABILITY.md`. Gaya: `docs/DESIGN.md`.
- **Emoji/gradien/ikon berlebih**: dilarang (lihat `docs/DESIGN.md`).

## Perintah
- `npm run dev` : server pengembangan.
- `npm test` : unit test (Vitest, tanpa DB).
- `npm run build` : `prisma generate` + build produksi.
- `npm run seed` : reset & isi ulang data dummy.
- `npm run migrate` : `prisma migrate dev`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
