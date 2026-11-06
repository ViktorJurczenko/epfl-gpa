-- Migration 20260630161007: create_semester_entries_and_scenarios
--
-- Already applied to the live project (buininrpmmdpljdwlyri). Do not edit or
-- re-run it: a schema change is a NEW migration file. The SQL statements are
-- the original text recorded in supabase_migrations.schema_migrations; only
-- the explanatory comments were added afterwards (comments don't change what
-- the file does). See docs/database.md for the plain-language guide.
--
-- SQL reading notes:
--   uuid               a random 128-bit id, e.g. 3f2b...; gen_random_uuid() makes one
--   text               a string of any length
--   jsonb              a JSON document stored in binary form (queryable with -> and ->>)
--   timestamptz        a date + time with time zone; now() is the moment of the insert
--   not null           the column must always have a value
--   default X          the value used when an insert doesn't provide one
--   primary key        the column that uniquely identifies a row (unique + not null)
--   references T(c)    a foreign key: the value must exist in table T, column c
--   on delete cascade  if that referenced row is deleted, delete this row too


-- semester_entries: one row per (user, bachelor, semester).
-- Courses stored as JSONB since they're always loaded/saved as a group.
create table public.semester_entries (
  id          uuid        primary key default gen_random_uuid(),
  -- auth.users is Supabase's built-in table of accounts. Deleting an account
  -- deletes its rows here (on delete cascade).
  user_id     uuid        not null references auth.users(id) on delete cascade,
  bachelor    text        not null,
  semester    text        not null,
  -- An array of {name, credits, grade, disabled, optional?} objects; the shape
  -- is only enforced by the app (src/lib/types.ts), not by the database.
  courses     jsonb       not null default '[]'::jsonb,
  created_at  timestamptz not null default now(),
  -- A user can't have the same semester of the same program twice. Postgres
  -- names this constraint semester_entries_user_id_bachelor_semester_key and
  -- builds an index for it automatically, which also speeds up "rows of this user".
  unique(user_id, bachelor, semester)
);

-- Row Level Security (RLS): once enabled, every query from the app sees no
-- rows at all, except the ones a policy below allows. This is what makes it
-- safe to ship the anon key in browser code.
alter table public.semester_entries enable row level security;

-- One policy per operation. auth.uid() is the id of the signed-in user making
-- the request (null when not signed in, so nothing matches).
--   using (...)       which existing rows the operation may see or touch
--   with check (...)  which rows the operation may produce (new or updated values)

create policy "select own semester_entries"
  on public.semester_entries for select
  using (auth.uid() = user_id);

-- Inserts have no existing row, so only `with check` applies: you can't insert
-- a row claiming to belong to someone else.
create policy "insert own semester_entries"
  on public.semester_entries for insert
  with check (auth.uid() = user_id);

-- Updates need both: `using` to touch only your rows, `with check` so you
-- can't change user_id to hand a row to someone else.
create policy "update own semester_entries"
  on public.semester_entries for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "delete own semester_entries"
  on public.semester_entries for delete
  using (auth.uid() = user_id);


-- scenarios: saved "what-if" snapshots. semester_entries stored as JSONB
-- because scenarios are always loaded and saved atomically as a whole.
create table public.scenarios (
  -- The app generates this id itself (crypto.randomUUID() in src/lib/scenarios.ts)
  -- so it can show the scenario before the insert returns; the default is unused.
  id               uuid        primary key default gen_random_uuid(),
  user_id          uuid        not null references auth.users(id) on delete cascade,
  name             text        not null,
  bachelor         text        not null default '',
  -- An array of {bachelor, semester, courses: [...]} objects, the same shape
  -- as the rows of semester_entries above.
  semester_entries jsonb       not null default '[]'::jsonb,
  created_at       timestamptz not null default now()
);

alter table public.scenarios enable row level security;

create policy "select own scenarios"
  on public.scenarios for select
  using (auth.uid() = user_id);

create policy "insert own scenarios"
  on public.scenarios for insert
  with check (auth.uid() = user_id);

create policy "update own scenarios"
  on public.scenarios for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "delete own scenarios"
  on public.scenarios for delete
  using (auth.uid() = user_id);
