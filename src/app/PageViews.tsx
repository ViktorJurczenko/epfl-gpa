import { Analytics } from '@vercel/analytics/react';
import { useLocation } from 'react-router';
import { withoutUrlDetails } from '../lib/withoutUrlDetails';
import { PAGE_PATHS, pageAt } from './pages';

/**
 * Counts a page view each time the page changes. Shows nothing.
 *
 * The page is given to `Analytics` because its own tracking misses an address that is replaced,
 * as after a sign-in. An unknown address counts as the home page, where it leads.
 */
function PageViews() {
  const { pathname } = useLocation();
  const path = PAGE_PATHS[pageAt(pathname)];
  // Vercel's script reports the full page address, which can hold a student's sign-in tokens,
  // so beforeSend removes them before anything is sent.
  return <Analytics route={path} path={path} beforeSend={withoutUrlDetails} />;
}

export default PageViews;
