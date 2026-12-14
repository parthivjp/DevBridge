create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('mentor', 'student')),
  display_name text not null check (char_length(display_name) between 1 and 80),
  created_at timestamptz not null default now()
);

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references public.profiles(id),
  student_id uuid references public.profiles(id),
  title text not null check (char_length(title) between 3 and 120),
  language text not null check (language in ('javascript', 'typescript', 'python', 'java', 'cpp', 'html', 'css', 'json')),
  status text not null default 'scheduled' check (status in ('scheduled', 'active', 'ended')),
  invite_token_hash text not null check (char_length(invite_token_hash) = 64),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  ended_at timestamptz,
  expires_at timestamptz not null,
  check (student_id is null or student_id <> mentor_id),
  check ((status = 'scheduled' and started_at is null and ended_at is null)
      or (status = 'active' and started_at is not null and ended_at is null)
      or (status = 'ended' and started_at is not null and ended_at is not null))
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  sender_id uuid references public.profiles(id),
  type text not null check (type in ('user', 'system')),
  content text not null check (char_length(content) between 1 and 2000),
  created_at timestamptz not null default now(),
  check ((type = 'user' and sender_id is not null) or (type = 'system' and sender_id is null))
);

create table if not exists public.code_snapshots (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  language text not null check (language in ('javascript', 'typescript', 'python', 'java', 'cpp', 'html', 'css', 'json')),
  content text not null check (char_length(content) <= 204800),
  updated_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create index if not exists sessions_mentor_id_idx on public.sessions(mentor_id);
create index if not exists sessions_student_id_idx on public.sessions(student_id);
create index if not exists sessions_status_idx on public.sessions(status);
create index if not exists sessions_expires_at_idx on public.sessions(expires_at);
create index if not exists messages_session_created_idx on public.messages(session_id, created_at);
create index if not exists code_snapshots_session_created_idx on public.code_snapshots(session_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.sessions enable row level security;
alter table public.messages enable row level security;
alter table public.code_snapshots enable row level security;

create policy "profiles_read_self"
  on public.profiles for select
  using (auth.uid() = id);

create policy "profiles_update_display_name"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "sessions_read_participants"
  on public.sessions for select
  using (auth.uid() = mentor_id or auth.uid() = student_id);

create policy "messages_read_participants"
  on public.messages for select
  using (
    exists (
      select 1 from public.sessions s
      where s.id = session_id
        and (auth.uid() = s.mentor_id or auth.uid() = s.student_id)
    )
  );

create policy "snapshots_read_participants"
  on public.code_snapshots for select
  using (
    exists (
      select 1 from public.sessions s
      where s.id = session_id
        and (auth.uid() = s.mentor_id or auth.uid() = s.student_id)
    )
  );

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles(id, role, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'role', 'student'),
    left(coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)), 80)
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();
