import { NextResponse } from 'next/server';
import { getSessionUser, requireSession } from '@/lib/auth';
import { CSV_TEMPLATE_NAME, csvTemplate, type CsvTransactionType } from '@/lib/services/csv';
import { exportCsv } from '@/lib/services/importExport';

/**
 * FR-1.4 — Unduh template & export data CSV (UTF-8, kompatibel Google Sheets).
 * Hanya untuk pengguna yang sudah login.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const user = await getSessionUser();
  if (!user) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  const url = new URL(request.url);
  const type = url.searchParams.get('type') as CsvTransactionType | null;
  if (!type || !(type in CSV_TEMPLATE_NAME)) {
    return new NextResponse('Tipe transaksi tidak dikenal.', { status: 400 });
  }

  const isTemplate = url.searchParams.get('template') === '1';
  const filename = isTemplate ? CSV_TEMPLATE_NAME[type] : `data-${type.toLowerCase()}.csv`;
  const content = isTemplate ? csvTemplate(type) : (await exportCsv(type)).content;

  return new NextResponse(content, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`
    }
  });
}
