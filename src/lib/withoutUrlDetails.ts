// Keeps students' sign-in tokens out of Vercel Web Analytics. When a student confirms their
// email, Supabase sends them back to the site with tokens in the address
// (`#access_token=...` or `?code=...`). Vercel's script reports the full address, so without
// this the tokens would be sent to Vercel, and whoever holds an access token can act as that
// student until it expires. Used as `beforeSend` in src/app/PageViews.tsx.

import type { BeforeSendEvent } from '@vercel/analytics/react';

/**
 * Returns a copy of the event whose address stops at the path, without the query string
 * (`?...`) and the hash (`#...`). Both are removed whole, so no list of secret names has to
 * be kept up to date.
 *
 * The path itself is still sent, so it must never hold private data. The address in the
 * browser doesn't change, so Supabase can still read the tokens and sign the student in.
 */
export function withoutUrlDetails(event: BeforeSendEvent): BeforeSendEvent {
  const url = new URL(event.url);
  url.search = '';
  url.hash = '';
  return { ...event, url: url.href };
}
