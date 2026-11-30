import { describe, it, expect } from 'vitest';
import { stockAlertLevel, ALERT_LABEL } from './alerts';

describe('FR-1.3: Peringatan batas minimum (reorder point)', () => {
  it('di bawah batas -> RED', () => {
    expect(stockAlertLevel(99, 100)).toBe('RED');
    expect(stockAlertLevel(0, 10)).toBe('RED');
  });

  it('mendekati batas (>=100% dan <120% batas) -> AMBER', () => {
    expect(stockAlertLevel(100, 100)).toBe('AMBER');
    expect(stockAlertLevel(119, 100)).toBe('AMBER');
  });

  it('aman (>=120% batas) -> OK', () => {
    expect(stockAlertLevel(120, 100)).toBe('OK');
    expect(stockAlertLevel(500, 100)).toBe('OK');
  });

  it('batas belum diatur (null / 0) -> tanpa peringatan', () => {
    expect(stockAlertLevel(5, null)).toBeNull();
    expect(stockAlertLevel(5, 0)).toBeNull();
    expect(stockAlertLevel(5, undefined)).toBeNull();
  });

  it('label peringatan berbahasa Indonesia', () => {
    expect(ALERT_LABEL.OK).toBe('Aman');
    expect(ALERT_LABEL.AMBER).toBe('Mendekati batas');
    expect(ALERT_LABEL.RED).toBe('Di bawah batas');
  });
});
