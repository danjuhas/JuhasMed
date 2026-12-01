import { describe, expect, it } from 'vitest';
import { formatCurrency } from '../../src/utils/format';

describe('formatCurrency', () => {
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
});
