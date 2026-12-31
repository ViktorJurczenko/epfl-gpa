import type { BeforeSendEvent } from '@vercel/analytics/react';

/**
 * Removes the query string and the hash from the address reported to Vercel Web
 * Analytics, and returns a new event.
 *
 * Vercel's script reports the full address. After an email confirmation, Supabase
 * puts sign-in tokens there (`#access_token=...`, or `?code=...`). Everything after
 * the path goes, so no list of secret names has to be kept up to date.
 */
export function withoutUrlDetails(event: BeforeSendEvent): BeforeSendEvent {
  const url = new URL(event.url);
  url.search = '';
  url.hash = '';
  return { ...event, url: url.href };
}
