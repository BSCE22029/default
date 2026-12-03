-- Only for a project where the FIRST version of schema.sql was already run (before due dates and notes).
-- A new project needs schema.sql alone.
alter table public.lms_items add column if not exists due_on date;
alter table public.lms_progress add column if not exists created_at timestamptz not null default now();
create table if not exists public.lms_notes (
  user_id uuid not null references public.lms_profiles(id) on delete cascade,
  item_id uuid not null, course_id uuid not null,
  text text not null default '' check (char_length(text) <= 4000),
  bookmarked boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, item_id),
  foreign key (item_id, course_id) references public.lms_items(id, course_id) on delete cascade
);
alter table public.lms_notes enable row level security;
drop policy if exists t_all on public.lms_notes;
create policy t_all on public.lms_notes for all to authenticated
  using (user_id = auth.uid() and lms_role() is not null)
  with check (user_id = auth.uid() and (lms_enrolled(course_id) or lms_teaches(course_id)));
revoke all on public.lms_notes from anon, authenticated;
grant select, insert, update, delete on public.lms_notes to authenticated;
