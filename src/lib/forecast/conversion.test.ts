import { describe, it, expect } from 'vitest';
import { convertPriceToRpPerKg } from './conversion';

describe('FR-2.1: Konversi harga acuan ke Rp/kg', () => {
  it('RP_KG: tanpa konversi', () => {
    expect(convertPriceToRpPerKg(48000, 'RP_KG', 0, 1000).pricePerKg).toBe(48000);
  });

  it('USD_TON: price * kurs / 1000', () => {
    // 2000 USD/ton * 15000 / 1000 = 30.000 Rp/kg
    const r = convertPriceToRpPerKg(2000, 'USD_TON', 15000, 1000);
    expect(r.pricePerKg).toBe(30000);
    expect(r.reason).toBeUndefined();
  });

  it('USD_TON tanpa kurs: null + "Kurs belum diatur."', () => {
    const r = convertPriceToRpPerKg(2000, 'USD_TON', 0, 1000);
    expect(r.pricePerKg).toBeNull();
    expect(r.reason).toBe('Kurs belum diatur.');
  });

  it('USD_TON kurs tidak valid: null', () => {
    expect(convertPriceToRpPerKg(2000, 'USD_TON', -1, 1000).pricePerKg).toBeNull();
    expect(convertPriceToRpPerKg(2000, 'USD_TON', NaN, 1000).pricePerKg).toBeNull();
  });

  it('harga <= 0: null', () => {
    expect(convertPriceToRpPerKg(0, 'RP_KG', 15000, 1000).pricePerKg).toBeNull();
    expect(convertPriceToRpPerKg(-5, 'RP_KG', 15000, 1000).pricePerKg).toBeNull();
  });

  it('factor default 1000 jika tidak valid', () => {
    const r = convertPriceToRpPerKg(2000, 'USD_TON', 15000, 0);
    expect(r.pricePerKg).toBe(30000);
  });
});