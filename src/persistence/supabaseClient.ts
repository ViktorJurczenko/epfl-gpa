/**
 * Supabase client singleton.
 *
 * Import `supabase` wherever you need database queries or auth calls:
 *   import { supabase } from './supabaseClient';
 *
 * Never call createClient() a second time in another file -- Supabase
 * relies on a single instance to share the auth session and realtime socket.
 *
 * Environment variables (stored in .env.local -- gitignored, never committed):
 *   VITE_SUPABASE_URL      -- the project's REST API base URL
 *   VITE_SUPABASE_ANON_KEY -- the publishable key (safe to use in browser code
 *                            because Row Level Security limits every query to
 *                            the signed-in user's own rows)
 *
 * Typed with the generated Database type so every table query gets
 * autocompletion and compile-time column checking. Re-generate the types
 * whenever the schema changes (see database.types.ts for instructions).
 */

import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

const supabaseUrl = import.meta.env['VITE_SUPABASE_URL'] as string | undefined;
const supabaseKey = import.meta.env['VITE_SUPABASE_ANON_KEY'] as string | undefined;

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY -- ' +
      'make sure your .env.local file exists and contains both variables.',
  );
}

export const supabase = createClient<Database>(supabaseUrl, supabaseKey);
