import { describe, expect, it } from 'vitest';
import { en } from '../../src/i18n/en';
import { fr } from '../../src/i18n/fr';
import type { TranslationKey } from '../../src/i18n/i18n';

// Sorted, since a translation may need its placeholders in another order.
const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

describe('dictionaries', () => {
  // The compiler checks that both languages have the same keys, not what the texts contain.
  it.each(Object.keys(en) as TranslationKey[])(
    'uses the same placeholders in both languages for %s',
    (key) => {
      expect(placeholders(fr[key])).toEqual(placeholders(en[key]));
    },
  );
});
