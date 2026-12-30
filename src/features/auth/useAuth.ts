import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../../persistence/supabaseClient';

/**
 * The signed-in Supabase user, kept in sync with the session, and a sign-out.
 * `user` is null while the session is being restored and when nobody is
 * signed in.
 */
export function useAuth(): { user: User | null; signOut: () => Promise<void> } {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    // Restore an existing session on first load (e.g. after a page refresh).
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    // Sign-in, sign-out and token refreshes all arrive here.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return { user, signOut };
}
