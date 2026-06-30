import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY — check your .env.local file.');
}

// Single shared client instance. Import this wherever you need DB or Auth
// access — never create a second createClient() call in another file.
export const supabase = createClient<Database>(supabaseUrl, supabaseKey);
