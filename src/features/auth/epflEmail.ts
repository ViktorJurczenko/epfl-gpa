// The check on the address typed in the sign-in and sign-up form (AuthPage.tsx).
// It only catches typos before a request is sent. It protects nothing, since the
// Supabase API can be called without this page: restricting who can sign up is
// the server's job.

// Two or more parts separated by single dots, each starting with a letter or a
// digit: jean.dupont2, jean-pierre.dupont, jean.de.la.fontaine. EPFL's exact
// rules aren't confirmed, so this is loose on purpose: refusing a real address
// would lock a student out.
const EPFL_EMAIL_RE = /^[a-z0-9][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*)+@epfl\.ch$/;

/**
 * Trims and lowercases a typed address, and checks that it looks like
 * name.surname@epfl.ch.
 *
 * @returns the cleaned address to send to Supabase, or null when it is not valid.
 */
export function parseEpflEmail(input: string): string | null {
  const email = input.trim().toLowerCase();
  return EPFL_EMAIL_RE.test(email) ? email : null;
}
