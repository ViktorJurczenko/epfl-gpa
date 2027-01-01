import { describe, expect, it } from 'vitest';
import { PAGE_PATHS, pageAt, pageToShow } from '../../src/app/pages';
import type { Page } from '../../src/app/pages';

describe('pageAt', () => {
  it.each<[string, Page]>([
    ['/', 'home'],
    ['/sign-in', 'auth'],
    ['/calculator', 'calculator'],
    ['/scenario', 'scenario'],
  ])('finds the page of %s', (pathname, page) => {
    expect(pageAt(pathname)).toBe(page);
  });

  it('ignores a slash at the end', () => {
    expect(pageAt('/calculator/')).toBe('calculator');
  });

  it.each(['/nothing-here', '/calculator/extra', '/Calculator'])(
    'leads the unknown address %s to the home page',
    (pathname) => {
      expect(pageAt(pathname)).toBe('home');
    },
  );
});

describe('pageToShow', () => {
  it('shows the scenario page while a draft is open', () => {
    expect(pageToShow(PAGE_PATHS.scenario, true, false)).toBe('scenario');
  });

  it('shows the calculator instead of a scenario page without a draft', () => {
    expect(pageToShow(PAGE_PATHS.scenario, false, false)).toBe('calculator');
  });

  it('shows the sign-in form to a guest', () => {
    expect(pageToShow(PAGE_PATHS.auth, false, false)).toBe('auth');
  });

  it('shows the calculator instead of the sign-in form to a signed-in user', () => {
    expect(pageToShow(PAGE_PATHS.auth, false, true)).toBe('calculator');
  });

  it('follows the address while a draft is still open', () => {
    // Just after the back button, before App.tsx has closed the draft.
    expect(pageToShow(PAGE_PATHS.calculator, true, false)).toBe('calculator');
  });

  it('keeps the home page for a signed-in user', () => {
    expect(pageToShow(PAGE_PATHS.home, false, true)).toBe('home');
  });
});
