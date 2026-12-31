import { describe, expect, it } from 'vitest';
import { withoutUrlDetails } from '../../src/lib/withoutUrlDetails';

describe('withoutUrlDetails', () => {
  it.each([
    [
      'the tokens Supabase puts in the hash',
      'https://gpa.test/#access_token=abc&refresh_token=def&type=signup',
      'https://gpa.test/',
    ],
    ['the code Supabase puts in the query', 'https://gpa.test/?code=abc', 'https://gpa.test/'],
    ['a query and a hash together', 'https://gpa.test/?code=abc#token=def', 'https://gpa.test/'],
    ['a query after a longer path', 'https://gpa.test/a/b?email=x', 'https://gpa.test/a/b'],
  ])('removes %s', (_case, url, expected) => {
    expect(withoutUrlDetails({ type: 'pageview', url }).url).toBe(expected);
  });

  it('keeps the event type and an address that has nothing to remove', () => {
    const event = { type: 'pageview' as const, url: 'https://gpa.test/scenarios' };
    expect(withoutUrlDetails(event)).toEqual(event);
  });

  it('does not change the event it is given', () => {
    const event = { type: 'pageview' as const, url: 'https://gpa.test/?code=abc' };
    withoutUrlDetails(event);
    expect(event.url).toBe('https://gpa.test/?code=abc');
  });
});
