-- Migration 20261204004708: harden_grants_policies_and_index
--
-- Applied to the live project on 04.12.2026. Do not edit or re-run it. The
-- statements are those applied; the comments here are fuller than the copy
-- recorded in supabase_migrations.schema_migrations.
--
-- Clears the open security and performance advisor warnings of 04.12.2026.
-- Behaviour for the app is unchanged: a signed-in user still reads and
-- writes only their own rows, and guests still never touch the database.
-- See docs/database.md ("Who can read and write what").


-- 1. rls_auto_enable() ------------------------------------------------------
-- A function that turns RLS on for every new table in `public`, run by the
-- event trigger `ensure_rls`. It comes from Supabase's project setup, not
-- from our migrations. It is SECURITY DEFINER (it runs with its owner's
-- rights, here `postgres`), and Postgres lets every role (PUBLIC) execute a
-- new function by default, so the REST API exposed it as
-- /rest/v1/rpc/rls_auto_enable to guests and users. Nothing needs to call
-- it by hand: an event trigger runs its function without checking EXECUTE.
-- The function may be missing from a fresh local database (CI's migration
-- check), hence the existence check: to_regprocedure() returns null for a
-- function that doesn't exist.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end
$$;


-- 2. Leftover table privileges ---------------------------------------------
-- The app needs only SELECT, INSERT, UPDATE, DELETE for `authenticated`
-- (migration 20260709143820) and nothing for `anon`. The project's defaults
-- also handed out:
--   REFERENCES  create a foreign key pointing at the table
--   TRIGGER     create a trigger on the table
--   TRUNCATE    empty the table at once, which ignores RLS
-- The REST API exposes none of these, so this is hygiene, not a hole.
revoke references, trigger, truncate on public.semester_entries from anon, authenticated;
revoke references, trigger, truncate on public.scenarios from anon, authenticated;


-- 3. Policies: evaluate auth.uid() once per query ---------------------------
-- Written as `auth.uid() = user_id`, Postgres may call auth.uid() again for
-- every row it checks. Wrapped in a sub-select, `(select auth.uid())`, it
-- becomes a value computed once per query (an "initplan"), and the rule is
-- the same. alter policy keeps each policy's name and operation, and
-- replaces only its condition.
alter policy "select own semester_entries" on public.semester_entries
  using ((select auth.uid()) = user_id);
alter policy "insert own semester_entries" on public.semester_entries
  with check ((select auth.uid()) = user_id);
alter policy "update own semester_entries" on public.semester_entries
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
alter policy "delete own semester_entries" on public.semester_entries
  using ((select auth.uid()) = user_id);

alter policy "select own scenarios" on public.scenarios
  using ((select auth.uid()) = user_id);
alter policy "insert own scenarios" on public.scenarios
  with check ((select auth.uid()) = user_id);
alter policy "update own scenarios" on public.scenarios
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
alter policy "delete own scenarios" on public.scenarios
  using ((select auth.uid()) = user_id);


-- 4. Index for scenarios.user_id ---------------------------------------------
-- Every query on scenarios filters by user_id (through the policies above),
-- and deleting an account looks up its scenarios to cascade the delete.
-- Without an index both read the whole table. semester_entries needs none:
-- its unique (user_id, bachelor, semester) constraint already has an index
-- starting with user_id.
create index scenarios_user_id_idx on public.scenarios (user_id);
