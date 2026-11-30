import { describe, it, expect } from 'vitest';
import { powderBalance, greenBeanNeeded } from './powder';

describe('FR-1.2: Saldo stok Kopi Ndeso Grade A / Grade B', () => {
  it('saldo = produksi dikurangi penjualan per grade', () => {
    const balance = powderBalance(
      [
        { grade: 'GRADE_A', quantityKg: 7 },
        { grade: 'GRADE_A', quantityKg: 7 },
        { grade: 'GRADE_B', quantityKg: 6 }
      ],
      [
        { grade: 'GRADE_A', quantityKg: 5 },
        { grade: 'GRADE_B', quantityKg: 4 },
        { grade: 'GRADE_B', quantityKg: 2 }
      ]
    );
    expect(balance.GRADE_A).toBe(9); // 14 - 5
    expect(balance.GRADE_B).toBe(0); // 6 - 6
  });

  it('tanpa data -> saldo nol', () => {
    const balance = powderBalance([], []);
    expect(balance.GRADE_A).toBe(0);
    expect(balance.GRADE_B).toBe(0);
  });

  it('grade tidak bercampur', () => {
    const balance = powderBalance([{ grade: 'GRADE_A', quantityKg: 10 }], []);
    expect(balance.GRADE_B).toBe(0);
  });
});

describe('FR-1.2: Rasio konversi green bean -> bubuk', () => {
  it('menghitung kebutuhan green bean dari kg bubuk (rasio 0,85)', () => {
    // 4 kg bubuk / 0,85 = 4,7058... -> dibulatkan 3 desimal
    expect(greenBeanNeeded(4, 0.85)).toBe(4.706);
  });

  it('rasio tidak valid -> 0 (tanpa pembagian nol)', () => {
    expect(greenBeanNeeded(4, 0)).toBe(0);
    expect(greenBeanNeeded(4, -1)).toBe(0);
  });

  it('rasio 1:1 -> kebutuhan sama dengan output', () => {
    expect(greenBeanNeeded(10, 1)).toBe(10);
  });
});
