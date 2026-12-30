// The Supabase calls behind the sign-in and sign-up form (AuthPage.tsx). The
// session itself is followed by useAuth.ts, which hears about a sign-in on its own.
import { supabase } from '../../persistence/supabaseClient';

/**
 * Signs in with an email and password.
 *
 * @returns null on success, otherwise Supabase's error message. It is always in
 * English, and doesn't reveal whether the email or the password is wrong.
 */
export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return error ? error.message : null;
}

/**
 * Creates an account. Supabase then sends a confirmation email, and the user
 * can't sign in before clicking its link.
 *
 * @returns null on success, otherwise Supabase's error message, always in English.
 */
export async function signUp(email: string, password: string): Promise<string | null> {
  const { error } = await supabase.auth.signUp({ email, password });
  return error ? error.message : null;
}
