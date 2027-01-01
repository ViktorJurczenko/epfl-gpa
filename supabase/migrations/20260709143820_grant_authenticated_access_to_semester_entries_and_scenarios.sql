-- Migration 20260709143820: grant_authenticated_access_to_semester_entries_and_scenarios
--
-- Already applied to the live project. Do not edit or re-run it. The SQL
-- statements are the original text; only these comments were added.
--
-- Why this exists: Postgres checks two separate things on every query.
--   1. GRANTs: may this *role* use this table at all (select/insert/...)?
--   2. RLS policies: of the rows in the table, which ones?
-- The app's requests run as the role `authenticated` when signed in and `anon`
-- when not. Tables created by the previous migration didn't come with these
-- grants (most likely the project's default privileges don't hand data access
-- to new tables; inferred from the live grants, not recorded anywhere), so
-- signed-in users would be refused before RLS was even consulted. `anon` gets
-- no data grants: guests never touch the database.
GRANT SELECT, INSERT, UPDATE, DELETE ON public.semester_entries TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.scenarios TO authenticated;
