-- Migration: create_plan_tables
--
-- Adds three tables that will replace `semester_entries` and `scenarios`, and
-- the function `save_plan` that writes to them. A plan is the main calculation
-- or a scenario. It has semesters, and each semester has courses with a grade:
--
--   plans  1 --- n  plan_semesters  1 --- n  plan_courses
--
-- The courses are typed rows instead of a JSON document, so the database can
-- check each value. Credits and names are not stored: they are looked up in
-- the catalog by course code.
-- This file only adds things. The old tables stay as they are, and the app
-- keeps using them until it is switched over.


-- 1. Tables -----------------------------------------------------------------

create table public.plans (
  -- The app chooses the id of a scenario, so a save that is sent twice finds
  -- the same row. The main plan gets its id from the default.
  id            uuid        primary key default gen_random_uuid(),
  user_id       uuid        not null references auth.users (id) on delete cascade,
  name          text        not null default '' check (char_length(name) <= 200),
  -- '' while no program is chosen.
  bachelor      text        not null default '' check (char_length(bachelor) <= 100),
  -- Such as '2025-26'. EPFL reuses course codes from one year to the next, so
  -- a code only has a meaning together with this year. It has no default,
  -- because a wrong year would be silent.
  academic_year text        not null check (academic_year ~ '^20[0-9]{2}-[0-9]{2}$'),
  -- true for the main calculation, false for a scenario.
  is_main       boolean     not null default false,
  created_at    timestamptz not null default now(),
  -- save_plan sets it on every save. A change made without save_plan doesn't.
  updated_at    timestamptz not null default now()
);

create table public.plan_semesters (
  id       uuid    primary key default gen_random_uuid(),
  plan_id  uuid    not null references public.plans (id) on delete cascade,
  -- The order in which the student did the semesters: 1, 2, ...
  position integer not null check (position >= 1),
  -- NULL (no value) means an extra semester. The check lets it through, since
  -- a check only refuses what is false, and comparing NULL gives NULL.
  -- The same semester may appear twice, for a student who redoes BA1.
  semester text    check (semester in ('BA1', 'BA2', 'BA3', 'BA4', 'BA5', 'BA6')),
  unique (plan_id, position)
);

create table public.plan_courses (
  plan_semester_id uuid    not null references public.plan_semesters (id) on delete cascade,
  course_code      text    not null check (char_length(course_code) between 1 and 50),
  -- The order of the courses on the semester's card: 1, 2, ...
  position         integer not null check (position >= 1),
  -- At most two decimals. The type numeric(3,2) would round before the check,
  -- so 0.999 would be stored as 1.00 instead of being refused. Steps of 0.25
  -- are not required, since the grade field accepts any typed value.
  grade            numeric not null check (grade between 1 and 6 and grade = round(grade, 2)),
  -- true when the student left the course out of the averages.
  disabled         boolean not null default false,
  -- A course appears once per semester, but can be retaken in another one.
  primary key (plan_semester_id, course_code),
  unique (plan_semester_id, position)
);


-- 2. Indexes ----------------------------------------------------------------
-- An index finds rows without reading the whole table. Primary keys and unique
-- constraints already have one, which covers plan_semesters.plan_id and
-- plan_courses.plan_semester_id, as both come first in theirs.

-- For "the plans of this user", and for the cascade when an account is deleted.
create index plans_user_id_idx on public.plans (user_id);

-- A partial index: it only holds the rows where is_main is true. Being unique,
-- it allows one main plan per user and any number of scenarios.
create unique index plans_one_main_per_user_idx on public.plans (user_id) where is_main;


-- 3. Who may use the tables (grants) ----------------------------------------
-- Supabase's defaults can give new tables more rights than the app needs, so
-- everything is taken back first. Signed-in users (`authenticated`) then get
-- the operations on rows. Guests (`anon`) get nothing.
revoke all on public.plans, public.plan_semesters, public.plan_courses
  from public, anon, authenticated;
grant select, insert, delete on public.plans to authenticated;
grant select, insert, update, delete on public.plan_semesters, public.plan_courses to authenticated;

-- Only these columns of a plan can change. Its id, owner, kind (is_main) and
-- creation date are fixed, so a main plan can't be turned into a scenario.
grant update (name, bachelor, academic_year, updated_at) on public.plans to authenticated;


-- 4. Which rows they may use (Row Level Security) ---------------------------
-- Without a policy, RLS hides every row. Each policy opens one operation:
--   using (...)       which existing rows it may see or touch
--   with check (...)  which rows it may produce
alter table public.plans enable row level security;
alter table public.plan_semesters enable row level security;
alter table public.plan_courses enable row level security;

-- plans: a signed-in user reads and writes only their own.
create policy "select own plans"
  on public.plans for select
  using ((select auth.uid()) = user_id);

create policy "insert own plans"
  on public.plans for insert
  with check ((select auth.uid()) = user_id);

create policy "update own plans"
  on public.plans for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "delete own plans"
  on public.plans for delete
  using ((select auth.uid()) = user_id);

-- plan_semesters: it has no user_id, so the owner is the one of its plan. The
-- sub-select lists the user's plans, and Postgres can compute it once per query
-- instead of once per row. On update, `with check` also refuses moving a
-- semester into another user's plan.
create policy "select own plan_semesters"
  on public.plan_semesters for select
  using (plan_id in (
    select plans.id from public.plans where plans.user_id = (select auth.uid())
  ));

create policy "insert own plan_semesters"
  on public.plan_semesters for insert
  with check (plan_id in (
    select plans.id from public.plans where plans.user_id = (select auth.uid())
  ));

create policy "update own plan_semesters"
  on public.plan_semesters for update
  using (plan_id in (
    select plans.id from public.plans where plans.user_id = (select auth.uid())
  ))
  with check (plan_id in (
    select plans.id from public.plans where plans.user_id = (select auth.uid())
  ));

create policy "delete own plan_semesters"
  on public.plan_semesters for delete
  using (plan_id in (
    select plans.id from public.plans where plans.user_id = (select auth.uid())
  ));

-- plan_courses: the same rule, one level further down.
create policy "select own plan_courses"
  on public.plan_courses for select
  using (plan_semester_id in (
    select plan_semesters.id
    from public.plan_semesters
    join public.plans on plans.id = plan_semesters.plan_id
    where plans.user_id = (select auth.uid())
  ));

create policy "insert own plan_courses"
  on public.plan_courses for insert
  with check (plan_semester_id in (
    select plan_semesters.id
    from public.plan_semesters
    join public.plans on plans.id = plan_semesters.plan_id
    where plans.user_id = (select auth.uid())
  ));

create policy "update own plan_courses"
  on public.plan_courses for update
  using (plan_semester_id in (
    select plan_semesters.id
    from public.plan_semesters
    join public.plans on plans.id = plan_semesters.plan_id
    where plans.user_id = (select auth.uid())
  ))
  with check (plan_semester_id in (
    select plan_semesters.id
    from public.plan_semesters
    join public.plans on plans.id = plan_semesters.plan_id
    where plans.user_id = (select auth.uid())
  ));

create policy "delete own plan_courses"
  on public.plan_courses for delete
  using (plan_semester_id in (
    select plan_semesters.id
    from public.plan_semesters
    join public.plans on plans.id = plan_semesters.plan_id
    where plans.user_id = (select auth.uid())
  ));


-- 5. save_plan --------------------------------------------------------------
-- Writes a whole plan, replacing its previous version, and returns its id. A
-- function call is one transaction: if any line fails, nothing is written.
--
-- p_semesters lists the semesters, and the courses in each, in the order to keep:
--   [{"semester": "BA1",
--     "courses": [{"course_code": "CS-101", "grade": 4.5, "disabled": false}]}]
-- p_id is required for a scenario. It is ignored for the main plan, which is
-- found by its owner, so two new tabs can't create two main plans.
--
-- Two saves of the same plan at once: writing the row in `plans` locks it until
-- the transaction ends, so the second save waits there, then replaces
-- everything the first one wrote. The last save wins, and rows never mix.
--
-- security invoker: it runs with the caller's rights, so the policies above
-- apply inside it. `set search_path = ''`: only names written with their schema
-- are found, so nobody can slip in their own version of a table or function.
create function public.save_plan(
  p_is_main       boolean,
  p_name          text,
  p_bachelor      text,
  p_academic_year text,
  p_semesters     jsonb,
  p_id            uuid default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  -- The owner is the signed-in user, never a value sent by the browser.
  current_user_id   uuid := (select auth.uid());
  saved_plan_id     uuid;
  saved_semester_id uuid;
  semester_item     jsonb;
  semester_position bigint;
begin
  if current_user_id is null then
    raise exception 'You must be signed in to save a plan' using errcode = 'insufficient_privilege';
  end if;

  -- A missing list would read as an empty one and erase the saved semesters.
  if jsonb_typeof(p_semesters) is distinct from 'array' then
    raise exception 'p_semesters must be a list' using errcode = 'invalid_parameter_value';
  end if;

  -- The plan's own row: insert it, or update it if it is already there.
  -- created_at is left out of the update, so it stays the first save's.
  if p_is_main then
    insert into public.plans (user_id, name, bachelor, academic_year, is_main)
    values (current_user_id, p_name, p_bachelor, p_academic_year, true)
    on conflict (user_id) where is_main do update
      set name          = excluded.name,
          bachelor      = excluded.bachelor,
          academic_year = excluded.academic_year,
          updated_at    = now()
    returning id into saved_plan_id;
  else
    if p_id is null then
      raise exception 'A scenario needs p_id' using errcode = 'invalid_parameter_value';
    end if;

    -- If the id belongs to another user, the update policy raises an error. If
    -- it is a main plan, the `where` below skips the update and returns no id.
    insert into public.plans (id, user_id, name, bachelor, academic_year, is_main)
    values (p_id, current_user_id, p_name, p_bachelor, p_academic_year, p_is_main)
    on conflict (id) do update
      set name          = excluded.name,
          bachelor      = excluded.bachelor,
          academic_year = excluded.academic_year,
          updated_at    = now()
      where not plans.is_main
    returning id into saved_plan_id;

    if saved_plan_id is null then
      raise exception 'This id is not one of your scenarios'
        using errcode = 'insufficient_privilege';
    end if;
  end if;

  -- Replace the content. Deleting a semester deletes its courses (cascade).
  delete from public.plan_semesters where plan_id = saved_plan_id;

  -- `with ordinality` numbers the items of the list: 1, 2, ...
  for semester_item, semester_position in
    select item, item_number
    from jsonb_array_elements(p_semesters) with ordinality as list (item, item_number)
  loop
    -- A missing "semester" would read as an extra semester, and missing
    -- "courses" as none, so both must be there.
    if not semester_item ? 'semester'
      or jsonb_typeof(semester_item -> 'courses') is distinct from 'array'
    then
      raise exception 'Semester % must have "semester" and a list of "courses"', semester_position
        using errcode = 'invalid_parameter_value';
    end if;

    insert into public.plan_semesters (plan_id, position, semester)
    values (saved_plan_id, semester_position, semester_item ->> 'semester')
    returning id into saved_semester_id;

    -- ->> reads a field as text, and :: converts it to the column's type. A
    -- missing field gives NULL, which the table refuses.
    insert into public.plan_courses (plan_semester_id, position, course_code, grade, disabled)
    select
      saved_semester_id,
      item_number,
      item ->> 'course_code',
      (item ->> 'grade')::numeric,
      (item ->> 'disabled')::boolean
    from jsonb_array_elements(semester_item -> 'courses') with ordinality as list (item, item_number);
  end loop;

  return saved_plan_id;
end;
$$;

-- Every role may execute a new function by default, and the REST API exposes
-- it. Only signed-in users need this one.
revoke execute on function public.save_plan(boolean, text, text, text, jsonb, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.save_plan(boolean, text, text, text, jsonb, uuid)
  to authenticated;
