/**
 * The pages of the app, their addresses, and which page an address leads to. Used by App.tsx,
 * which shows the pages, and PageViews.tsx, which counts them.
 */

/**
 * - `home`: the landing page
 * - `auth`: the EPFL sign-in and sign-up form
 * - `calculator`: the main calculation
 * - `scenario`: the draft of a "what-if" scenario
 */
export type Page = 'home' | 'auth' | 'calculator' | 'scenario';

/**
 * The address of each page. Vercel Web Analytics records them, so they must never hold personal
 * data, such as an email or a scenario's name or id.
 */
export const PAGE_PATHS: Record<Page, string> = {
  home: '/',
  auth: '/sign-in',
  calculator: '/calculator',
  scenario: '/scenario',
};

/**
 * Finds the page of an address.
 *
 * @param pathname the path of the address, such as `/calculator`. A slash at the end is ignored
 * @returns the page, or `home` when no page has this address
 */
export function pageAt(pathname: string): Page {
  switch (pathname.replace(/\/$/, '')) {
    case PAGE_PATHS.auth:
      return 'auth';
    case PAGE_PATHS.calculator:
      return 'calculator';
    case PAGE_PATHS.scenario:
      return 'scenario';
    default:
      return 'home';
  }
}

/**
 * Chooses the page to show, since an address can be opened when its page has nothing to show.
 *
 * @param pathname the path of the address, such as `/calculator`
 * @param draftOpen whether a scenario draft is open. It lives in memory only, so it is gone after
 * a refresh
 * @param signedIn whether a user is signed in
 * @returns the page of the address, or `calculator` instead of a scenario page without a draft
 * and of a sign-in form for someone already signed in
 */
export function pageToShow(pathname: string, draftOpen: boolean, signedIn: boolean): Page {
  const page = pageAt(pathname);
  if (page === 'scenario' && !draftOpen) return 'calculator';
  if (page === 'auth' && signedIn) return 'calculator';
  return page;
}
