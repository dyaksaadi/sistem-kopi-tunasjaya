// FR-1.3: Stock ledger (masuk/keluar per tanggal, filter item & rentang tanggal)
// dan daftar peringatan batas minimum per item.
import {
  buildLedger,
  itemStatuses,
  type ItemStatus,
  type LedgerEntry,
  type LedgerFilter
} from '@/lib/inventory/ledger';
import { getLimits, getMovementSource, getPackaging } from './movements';

/** Daftar peringatan seluruh item (stok tahap, bubuk, kemasan) dengan level amber/red. */
export async function getAlerts(): Promise<ItemStatus[]> {
  const [src, limits, packaging] = await Promise.all([getMovementSource(), getLimits(), getPackaging()]);
  return itemStatuses(src, limits, packaging);
}

/** Baris ledger sesuai filter item dan rentang tanggal (FR-1.3). */
export async function getLedger(filter: LedgerFilter = {}): Promise<LedgerEntry[]> {
  const src = await getMovementSource();
  return buildLedger(src, filter);
}
