import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../../persistence/supabaseClient';

interface Auth {
  /** Null while the session is being restored and when nobody is signed in. */
  user: User | null;
  /** True when the saved session couldn't be read, so `user` may be wrongly null. */
  sessionCheckFailed: boolean;
  /**
   * Signs out `userId`, but not another account that signed in meanwhile from
   * another tab. Resolves to false, never rejects, when nobody was signed out.
   */
  signOut: (userId: string) => Promise<boolean>;
}

/** The signed-in Supabase user, kept in sync with the session, and a sign-out. */
export function useAuth(): Auth {
  const [user, setUser] = useState<User | null>(null);
  const [sessionCheckFailed, setSessionCheckFailed] = useState(false);

  useEffect(() => {
    /** Tells the user why they may look signed out. */
    function showSessionError(error: unknown) {
      console.error('Checking the session failed:', error);
      setSessionCheckFailed(true);
    }

    // Restore an existing session on first load (e.g. after a page refresh).
    supabase.auth
      .getSession()
      .then(({ data: { session }, error }) => {
        if (error) showSessionError(error);
        else setUser(session?.user ?? null);
      })
      .catch(showSessionError);

    // Sign-in, sign-out and token refreshes all arrive here.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      // Only a session proves the check wrong: after a failed one, Supabase
      // also reports "no session" here.
      if (session) setSessionCheckFailed(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  return { user, sessionCheckFailed, signOut };
}

/** The contract is on `Auth.signOut`. Outside the hook, since it uses no state of it. */
async function signOut(userId: string): Promise<boolean> {
  try {
    // Tabs share the stored session, so it can be newer than `user`.
    const { data } = await supabase.auth.getSession();
    if (data.session && data.session.user.id !== userId) return false;
    const { error } = await supabase.auth.signOut();
    if (error) console.error('Signing out failed:', error);
    return !error;
  } catch (error) {
    console.error('Signing out failed:', error);
    return false;
  }
}
