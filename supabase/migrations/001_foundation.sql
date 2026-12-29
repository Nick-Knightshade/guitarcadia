-- Guitarcadia companion app: foundation
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run: it only creates what is missing and refreshes the rules.
--
-- Who can do what
--   * roster      = the approved list. Only emails on it (and switched on) get in.
--   * teacher     = a roster row with role 'teacher'. Can read and change everything.
--   * student     = a roster row linked to a students row. Can read the studio's
--                   public profiles, and only their own private details.
--   * anyone else (signed in or not) sees nothing.

-- ---------------------------------------------------------------- tables

create table if not exists public.students (
  id              text primary key check (id ~ '^[a-z0-9_-]+$'),
  name            text not null,
  total_level     int  not null default 0,
  prestige_level  int  not null default 0,
  prestige_tier   text not null default 'wood',
  avatar_url      text,
  location        text not null default 'Default Studio',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- details only the student themself and the teacher may see
create table if not exists public.student_private (
  student_id       text primary key references public.students(id) on delete cascade,
  drive_folder_url text,
  teacher_notes    text
);

create table if not exists public.roster (
  email       text primary key check (email = lower(email) and email like '%@%'),
  student_id  text references public.students(id) on delete set null,
  role        text not null default 'student' check (role in ('student','teacher')),
  active      boolean not null default true,
  note        text,
  created_at  timestamptz not null default now()
);

create table if not exists public.skills (
  key        text primary key,
  name       text not null,
  color      text not null,
  sort       int  not null default 0,
  max_score  int  not null default 60
);

create table if not exists public.student_skills (
  student_id text not null references public.students(id) on delete cascade,
  skill_key  text not null references public.skills(key) on delete cascade,
  level      int  not null default 0,
  score      int  not null default 0,
  primary key (student_id, skill_key)
);

create table if not exists public.currencies (
  key   text primary key,
  name  text not null,
  icon  text,
  sort  int not null default 0
);

create table if not exists public.student_currencies (
  student_id   text not null references public.students(id) on delete cascade,
  currency_key text not null references public.currencies(key) on delete cascade,
  amount       int  not null default 0,
  primary key (student_id, currency_key)
);

create table if not exists public.songs (
  id         bigint generated always as identity primary key,
  student_id text not null references public.students(id) on delete cascade,
  title      text not null,
  artist     text,
  status     text not null default 'learning',
  sort       int  not null default 0
);

create table if not exists public.games (
  id                 text primary key,
  sort               int  not null default 0,
  title              text not null,
  tagline            text,
  skills             text[] not null default '{}',
  icon               text,
  url                text,
  status             text not null default 'coming-soon',
  unlock_total_level int  not null default 0
);

-- reward rules you can tweak without code changes (used by later steps)
create table if not exists public.reward_settings (
  key         text primary key,
  value       jsonb not null,
  description text
);

-- every reward ever given, so totals can be recalculated if the rules change
create table if not exists public.reward_events (
  id         bigint generated always as identity primary key,
  student_id text not null references public.students(id) on delete cascade,
  source     text not null,
  payload    jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- helper checks

create or replace function public.current_email() returns text
language sql stable set search_path = '' as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''))
$$;

create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.roster r
                 where r.email = public.current_email() and r.active)
$$;

create or replace function public.is_teacher() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.roster r
                 where r.email = public.current_email() and r.active and r.role = 'teacher')
$$;

create or replace function public.my_student_id() returns text
language sql stable security definer set search_path = '' as $$
  select r.student_id from public.roster r
  where r.email = public.current_email() and r.active
  limit 1
$$;

-- ---------------------------------------------------------------- access rules

alter table public.students           enable row level security;
alter table public.student_private    enable row level security;
alter table public.roster             enable row level security;
alter table public.skills             enable row level security;
alter table public.student_skills     enable row level security;
alter table public.currencies         enable row level security;
alter table public.student_currencies enable row level security;
alter table public.songs              enable row level security;
alter table public.games              enable row level security;
alter table public.reward_settings    enable row level security;
alter table public.reward_events      enable row level security;

do $$
declare t text;
begin
  -- studio-wide tables: every active member reads, only the teacher writes
  foreach t in array array['students','skills','student_skills','currencies',
                           'student_currencies','songs','games','reward_settings']
  loop
    execute format('drop policy if exists member_read on public.%I', t);
    execute format('drop policy if exists teacher_write on public.%I', t);
    execute format('create policy member_read on public.%I for select to authenticated using (public.is_member())', t);
    execute format('create policy teacher_write on public.%I for all to authenticated using (public.is_teacher()) with check (public.is_teacher())', t);
  end loop;
end $$;

drop policy if exists own_or_teacher_read on public.student_private;
drop policy if exists teacher_write on public.student_private;
create policy own_or_teacher_read on public.student_private for select to authenticated
  using (public.is_teacher() or student_id = public.my_student_id());
create policy teacher_write on public.student_private for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists own_or_teacher_read on public.roster;
drop policy if exists teacher_write on public.roster;
create policy own_or_teacher_read on public.roster for select to authenticated
  using (public.is_teacher() or email = public.current_email());
create policy teacher_write on public.roster for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());

drop policy if exists own_or_teacher_read on public.reward_events;
drop policy if exists teacher_write on public.reward_events;
create policy own_or_teacher_read on public.reward_events for select to authenticated
  using (public.is_teacher() or student_id = public.my_student_id());
create policy teacher_write on public.reward_events for all to authenticated
  using (public.is_teacher()) with check (public.is_teacher());

-- the app talks to these tables only as a signed-in user; the rules above decide the rest
revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
revoke execute on all functions in schema public from anon, public;
grant execute on function public.current_email(), public.is_member(),
  public.is_teacher(), public.my_student_id() to authenticated;

-- ---------------------------------------------------------------- starting data

insert into public.skills (key, name, color, sort) values
  ('chords','Chords','#e2454f',1), ('arpeggios','Arpeggios','#5b6fe0',2),
  ('scales','Scales','#4fa968',3), ('lead','Lead','#57c7dd',4),
  ('theory','Theory','#949494',5), ('songs','Songs','#e8c93a',6),
  ('singing','Singing','#e08a3a',7), ('technique','Technique','#9b5de0',8),
  ('songwriting','Songwriting','#d4af37',9), ('production','Production','#2f6b3a',10)
on conflict (key) do nothing;

insert into public.currencies (key, name, icon, sort) values
  ('fragments','Golden Fragments','assets/shared/icon_fragments.png',1),
  ('chests','Golden Pick Chests','assets/shared/icon_chests.png',2),
  ('picks','Golden Picks','assets/shared/icon_picks.png',3)
on conflict (key) do nothing;

insert into public.reward_settings (key, value, description) values
  ('skill_max_score', '60', 'Points needed to fill one skill level')
on conflict (key) do nothing;
