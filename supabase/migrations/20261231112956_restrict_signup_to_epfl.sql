-- Migration: restrict_signup_to_epfl
--
-- Only @epfl.ch addresses may create an account. Until now only the form in
-- the browser checked this, and anyone can call the sign-up API directly with
-- the public anon key.
-- See docs/database.md ("Sign-up restriction").


-- 1. The rule ---------------------------------------------------------------
-- A "before user created" Auth hook: Supabase Auth calls this function with
-- the account about to be created. `{}` accepts it, an `error` object refuses
-- it and the message is sent back to the browser.
-- The pattern reads: some characters that are neither @ nor a space, then
-- exactly "@epfl.ch". lower() makes the check ignore capitals. A missing
-- email gives null, which is not true, so it falls through to the refusal.
-- `set search_path = ''` makes the function resolve only built-in names, so
-- nobody can slip in their own version of a function it calls.
create function public.hook_restrict_signup_to_epfl(event jsonb)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case
    when lower(event -> 'user' ->> 'email') ~ '^[^@[:space:]]+@epfl\.ch$' then '{}'::jsonb
    else jsonb_build_object(
      'error', jsonb_build_object(
        'http_code', 403,
        'message', 'Only @epfl.ch email addresses can create an account.'
      )
    )
  end;
$$;


-- 2. Who may run it ----------------------------------------------------------
-- Every role may execute a new function by default, and the REST API would
-- expose it. Only Supabase Auth's own role needs it (its owner, postgres,
-- keeps the right).
revoke execute on function public.hook_restrict_signup_to_epfl(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.hook_restrict_signup_to_epfl(jsonb) to supabase_auth_admin;
