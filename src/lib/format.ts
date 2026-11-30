// Format tampilan sesuai docs/DESIGN.md & PRD bagian 8:
// Rupiah "Rp 1.234.567", kg memakai pemisah ribuan Indonesia, tanggal Indonesia (WIB).

const rupiahFmt = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0
});

const kgFmt = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 3
});

const dateFmt = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: '2-digit',
  month: 'short',
  year: 'numeric'
});

// Kunci tanggal versi WIB (YYYY-MM-DD) — dipakai pengelompokan ledger.
const dayKeyFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

/** Rp 1.234.567 */
export function formatRupiah(value: number): string {
  if (!Number.isFinite(value)) return 'Rp 0';
  return rupiahFmt.format(Math.round(value));
}

/** 1.234,5 kg */
export function formatKg(value: number): string {
  if (!Number.isFinite(value)) return '0 kg';
  return `${kgFmt.format(value)} kg`;
}

/** 1.234,5 pcs */
export function formatPcs(value: number): string {
  if (!Number.isFinite(value)) return '0 pcs';
  return `${kgFmt.format(value)} pcs`;
}

/** Angka polos dengan pemisah ribuan Indonesia (untuk kolom tabel). */
export function formatNumber(value: number, digits = 0): string {
  if (!Number.isFinite(value)) return '0';
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  }).format(value);
}

/** 28 Nov 2026 (ditampilkan dalam WIB) */
export function formatDateWIB(date: Date | string): string {
  return dateFmt.format(typeof date === 'string' ? new Date(date) : date);
}

/** YYYY-MM-DD menurut WIB — untuk input type="date" dan pengelompokan ledger. */
export function wibDateKey(date: Date | string): string {
  return dayKeyFmt.format(typeof date === 'string' ? new Date(date) : date);
}

/** Input date form -> DateTime UTC (tengah malam WIB = 17:00 UTC sehari sebelumnya). */
export function parseDateInput(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

/** Decimal Prisma -> number. */
export function toNum(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}
