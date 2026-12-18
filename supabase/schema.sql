create extension if not exists pgcrypto;

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  teacher text,
  color text,
  created_at timestamptz not null default now()
);

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  weekday smallint not null check (weekday between 1 and 7),
  start_time time not null,
  end_time time not null,
  week_type text not null default 'all' check (week_type in ('all', 'odd', 'even')),
  lesson_type text,
  room text,
  notes text,
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null,
  description text,
  due_at timestamptz,
  status text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  created_at timestamptz not null default now()
);

create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  title text not null,
  storage_path text not null,
  mime_type text,
  created_at timestamptz not null default now()
);

create index if not exists lessons_user_weekday_idx on public.lessons(user_id, weekday);
create index if not exists tasks_user_due_idx on public.tasks(user_id, due_at);
create index if not exists materials_user_subject_idx on public.materials(user_id, subject_id);

alter table public.subjects enable row level security;
alter table public.lessons enable row level security;
alter table public.tasks enable row level security;
alter table public.materials enable row level security;

drop policy if exists "owner access" on public.subjects;
create policy "owner access" on public.subjects
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "owner access" on public.lessons;
create policy "owner access" on public.lessons
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "owner access" on public.tasks;
create policy "owner access" on public.tasks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "owner access" on public.materials;
create policy "owner access" on public.materials
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
