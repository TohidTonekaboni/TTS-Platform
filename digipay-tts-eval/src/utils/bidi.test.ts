import { expect, test } from 'vitest';
import { mixedParts, textDirection } from './bidi';

test('Persian direction is independent of leading codes and digits', () => {
  expect(textDirection('DigiPay ۱۴۰۵ فعال شد.')).toBe('rtl');
  expect(textDirection('PDF 2026')).toBe('ltr');
  expect(textDirection('۱۲۳۴')).toBe('ltr');
});

test('isolate English phrases, identifiers, dates and amounts without changing text', () => {
  const text = 'خرید  Buy Now Pay Later با DP-۰۷B در ۱۴۰۵/۰۲/۰۹، ساعت 08:۳۵ با تخفیف ۱۲٫۵٪ و مبلغ 1٬۲۵۰٬000 تومان.';
  const parts = mixedParts(text);
  expect(parts.join('')).toBe(text);
  expect(parts.filter((_, i) => i % 2)).toEqual([
    'Buy Now Pay Later', 'DP-۰۷B', '۱۴۰۵/۰۲/۰۹', '08:۳۵', '۱۲٫۵٪', '1٬۲۵۰٬000',
  ]);
});
