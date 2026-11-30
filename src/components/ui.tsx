// Komponen presentasi bersama — mengikuti docs/DESIGN.md:
// border tipis, radius kecil, tanpa bayangan tebal, tanpa ikon di kartu/judul/tombol.
import type { ReactNode } from 'react';
import { ALERT_LABEL, type StockAlertLevel } from '@/lib/inventory/alerts';

export const inputCls =
  'w-full h-10 px-3 rounded-md border border-line-strong bg-surface text-ink text-sm';
export const selectCls = inputCls;
export const btnPrimary =
  'h-10 px-4 rounded-md bg-accent hover:bg-accent-hover text-white text-sm font-medium';
export const btnSecondary =
  'h-10 px-4 rounded-md border border-line-strong bg-surface text-ink text-sm hover:bg-app';

export function PageHeader({
  title,
  description,
  actions
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold leading-tight">{title}</h1>
        {description && <p className="text-sm text-muted mt-1 max-w-[75ch]">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function Card({
  title,
  description,
  children,
  footer,
  className = ''
}: {
  title?: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`bg-surface border border-line rounded-lg ${className}`}>
      {(title || description) && (
        <header className="px-4 py-3 border-b border-line">
          {title && <h2 className="text-sm font-semibold">{title}</h2>}
          {description && <p className="text-xs text-muted mt-0.5">{description}</p>}
        </header>
      )}
      <div className="p-4">{children}</div>
      {footer && <div className="px-4 py-3 border-t border-line text-xs text-muted">{footer}</div>}
    </section>
  );
}

/** Pesan ok / error / info (hasil aksi server). */
export function Notice({
  tone,
  children
}: {
  tone: 'ok' | 'error' | 'info';
  children: ReactNode;
}) {
  const cls =
    tone === 'ok'
      ? 'bg-ok-bg text-ok-ink border-ok-line'
      : tone === 'error'
        ? 'bg-danger-bg text-danger-ink border-danger-line'
        : 'bg-warn-bg text-warn-ink border-warn-line';
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={`text-sm border rounded-md px-3 py-2 mb-4 ${cls}`}
    >
      {children}
    </p>
  );
}

export type PillTone = 'ok' | 'warn' | 'danger' | 'neutral';

const PILL: Record<PillTone, string> = {
  ok: 'bg-ok-bg text-ok-ink border-ok-line',
  warn: 'bg-warn-bg text-warn-ink border-warn-line',
  danger: 'bg-danger-bg text-danger-ink border-danger-line',
  neutral: 'bg-app text-muted border-line'
};

/** Label status teks (Aman/Waspada/Bahaya, level stok) — warna status hanya sebagai indikator. */
export function StatusPill({ tone, children }: { tone: PillTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap border rounded-full px-2 py-0.5 text-xs font-medium ${PILL[tone]}`}
    >
      {children}
    </span>
  );
}

export interface Column {
  label: string;
  align?: 'left' | 'right';
}

/** Tabel sebagai komponen utama (docs/DESIGN.md). Angka rata kanan + tabular-nums. */
export function DataTable({
  columns,
  rows,
  empty = 'Belum ada data.'
}: {
  columns: Column[];
  rows: ReactNode[][];
  empty?: string;
}) {
  if (rows.length === 0) {
    return <p className="text-sm text-muted py-2">{empty}</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="border-b border-line-strong">
            {columns.map((c, i) => (
              <th
                key={i}
                scope="col"
                className={`py-2 pr-4 text-xs font-medium text-muted ${
                  c.align === 'right' ? 'text-right' : 'text-left'
                }`}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-line last:border-b-0">
              {row.map((cell, j) => (
                <td
                  key={j}
                  className={`py-2 pr-4 align-top ${
                    columns[j]?.align === 'right' ? 'text-right tnum' : ''
                  }`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  children
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-xs text-muted mb-1">
        {label}
      </label>
      {children}
      {hint && <p className="text-xs text-faint mt-1">{hint}</p>}
    </div>
  );
}

/** Keterangan "Data belum cukup" — dipakai bila angka tidak dapat dihitung dari data nyata. */
export function NotEnoughData({ children }: { children?: ReactNode }) {
  return (
    <p className="text-sm text-muted border border-dashed border-line-strong rounded-md px-3 py-2">
      {children ?? 'Data belum cukup.'}
    </p>
  );
}

/** Pesan hasil aksi server (?error= / ?ok=). */
export function ActionResult({ sp }: { sp: { error?: string; ok?: string } }) {
  return (
    <>
      {sp.error && <Notice tone="error">{sp.error}</Notice>}
      {sp.ok && <Notice tone="ok">{sp.ok}</Notice>}
    </>
  );
}

/** Level peringatan stok (FR-1.3) sebagai label berwarna + teks. */
export function AlertPill({ level }: { level: StockAlertLevel | null }) {
  if (level === null) return <StatusPill tone="neutral">Batas belum diatur</StatusPill>;
  const tone: PillTone = level === 'OK' ? 'ok' : level === 'AMBER' ? 'warn' : 'danger';
  return <StatusPill tone={tone}>{ALERT_LABEL[level]}</StatusPill>;
}
