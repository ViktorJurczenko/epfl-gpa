import { describe, expect, it } from 'vitest';
import { fillPlaceholders } from '../../src/lib/fillPlaceholders';

describe('fillPlaceholders', () => {
  it('fills each placeholder with its value, whatever the order of the values', () => {
    expect(fillPlaceholders('From {current} to {next}', { next: 'Physics', current: 'Data' })).toBe(
      'From Data to Physics',
    );
  });

  // String.replace gives $$, $&, $` and $' a special meaning in a replacement
  // text, so a scenario called "Plan $$" used to be shown as "Plan $".
  it.each(['Plan $$', '$&', '$`', "$'"])('does not alter a value containing %s', (name) => {
    expect(fillPlaceholders('Editing "{name}"', { name })).toBe(`Editing "${name}"`);
  });

  it('does not fill a placeholder that comes from a value', () => {
    // The values used to be put in one after the other, so the {count} brought
    // in by the name was filled too, and the real one was left empty.
    expect(fillPlaceholders('{name}: {count}', { name: '{count}', count: 3 })).toBe('{count}: 3');
  });

  it('accepts a number, 0 included', () => {
    expect(fillPlaceholders('{count} semester(s)', { count: 0 })).toBe('0 semester(s)');
  });

  it('leaves a placeholder without a value as it is', () => {
    expect(fillPlaceholders('{name}: {count}', { name: 'Plan' })).toBe('Plan: {count}');
    // toString exists on every object, but was not given as a value.
    expect(fillPlaceholders('{toString}', {})).toBe('{toString}');
  });

  it('ignores a value without a placeholder', () => {
    expect(fillPlaceholders('Sign out', { name: 'Plan' })).toBe('Sign out');
  });

  it('fills a placeholder used twice both times', () => {
    expect(fillPlaceholders('{name}, {name}', { name: 'Plan' })).toBe('Plan, Plan');
  });
});
