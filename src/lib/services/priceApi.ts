// FR-2.1: Adapter API harga komoditas (stub). Aktif hanya jika env var key ada.
// Aplikasi berfungsi penuh tanpa API.

export interface PriceApiAdapter {
  fetchLatest(): Promise<{ date: string; price: number; unit: 'RP_KG' | 'USD_TON' } | null>;
}

export function getPriceApiAdapter(): PriceApiAdapter | null {
  const key = process.env.COMMODITY_PRICE_API_KEY;
  if (!key) return null;
  // Stub: implementasi nyata akan memanggil endpoint eksternal.
  return {
    async fetchLatest() {
      return null;
    }
  };
}