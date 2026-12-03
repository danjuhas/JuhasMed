import { describe, expect, it } from 'vitest';
import {
  formatCurrency,
  formatFullTodayDate,
  formatMonthYear,
  formatQuantity,
  formatShortDate,
} from '../../src/utils/format';

describe('format utilities', () => {
  it('formats BRL, USD, and EUR independently of the selected UI language', () => {
    const ptEur = formatCurrency(1234.5, 'pt', 'EUR');
    expect(ptEur).toContain('€');
    expect(ptEur).toContain('1.234,50');

    const enBrl = formatCurrency(1234.5, 'en', 'BRL');
    expect(enBrl).toContain('R$');
    expect(enBrl).toContain('1,234.50');

    const esUsd = formatCurrency(99.9, 'es', 'USD');
    expect(esUsd).toMatch(/US\$|\$/);
    expect(esUsd).toContain('99,90');
  });

  it('formats quantities with locale-specific decimals', () => {
    expect(formatQuantity(12.5, 'pt')).toBe('12,5');
    expect(formatQuantity(12.5, 'en')).toBe('12.5');
    expect(formatQuantity(1000, 'en')).toBe('1,000');
  });

  it('formats short dates, month/year labels, and capitalized full dates', () => {
    expect(formatShortDate('2026-06-15', 'en')).toMatch(/Jun\s+15,\s+2026/i);
    expect(formatShortDate('invalid-date', 'en')).toBe('invalid-date');

    expect(formatMonthYear(2026, 5, 'en')).toMatch(/June\s+2026/i);

    const sampleDate = new Date(2026, 11, 3); // Thursday, Dec 3, 2026
    const ptFull = formatFullTodayDate('pt', sampleDate);
    expect(ptFull[0]).toBe(ptFull[0].toUpperCase());
    expect(ptFull.toLowerCase()).toContain('dezembro');

    const enFull = formatFullTodayDate('en', sampleDate);
    expect(enFull).toContain('December');
  });
});
