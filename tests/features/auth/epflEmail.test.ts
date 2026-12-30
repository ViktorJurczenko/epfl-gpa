import { describe, expect, it } from 'vitest';
import { parseEpflEmail } from '../../../src/features/auth/epflEmail';

describe('parseEpflEmail', () => {
  it.each([
    ['two parts', 'jean.dupont@epfl.ch', 'jean.dupont@epfl.ch'],
    ['a hyphen', 'jean-pierre.dupont@epfl.ch', 'jean-pierre.dupont@epfl.ch'],
    ['more than one dot', 'jean.de.la.fontaine@epfl.ch', 'jean.de.la.fontaine@epfl.ch'],
    ['a digit at the end', 'jean.dupont2@epfl.ch', 'jean.dupont2@epfl.ch'],
    ['a part starting with a digit', 'jean.2dupont@epfl.ch', 'jean.2dupont@epfl.ch'],
    ['one-character parts', 'j.d@epfl.ch', 'j.d@epfl.ch'],
    ['capitals, lowercased', 'Jean.DUPONT@EPFL.ch', 'jean.dupont@epfl.ch'],
    ['spaces around, trimmed', '  jean.dupont@epfl.ch\t', 'jean.dupont@epfl.ch'],
  ])('accepts %s', (_case, input, expected) => {
    expect(parseEpflEmail(input)).toBe(expected);
  });

  it.each([
    ['empty input', ''],
    ['only spaces', '   '],
    ['no domain', 'jean.dupont'],
    ['nothing before the @', '@epfl.ch'],
    ['no dot before the @', 'dupont@epfl.ch'],
    ['a leading dot', '.jean.dupont@epfl.ch'],
    ['a trailing dot', 'jean.dupont.@epfl.ch'],
    ['a doubled dot', 'jean..dupont@epfl.ch'],
    ['a first part starting with a hyphen', '-jean.dupont@epfl.ch'],
    ['a later part starting with a hyphen', 'jean.-dupont@epfl.ch'],
    ['a space inside', 'jean dupont.martin@epfl.ch'],
    ['an accented letter', 'jérôme.dupont@epfl.ch'],
    ['a plus tag', 'jean.dupont+test@epfl.ch'],
    ['a second @', 'jean.dupont@x@epfl.ch'],
    ['a subdomain', 'jean.dupont@alumni.epfl.ch'],
    ['a longer domain that starts with epfl.ch', 'jean.dupont@epfl.ch.evil.com'],
    ['a domain that ends with epfl.ch', 'jean.dupont@notepfl.ch'],
    ['another character in place of the domain dot', 'jean.dupont@epflxch'],
    ['a second line', 'jean.dupont@epfl.ch\nx@evil.com'],
  ])('rejects %s', (_case, input) => {
    expect(parseEpflEmail(input)).toBeNull();
  });
});
