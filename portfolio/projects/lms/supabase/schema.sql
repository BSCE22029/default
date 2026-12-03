-- LearnHub LMS schema for Supabase. Run once in the SQL editor. Everything is prefixed lms_ and no
-- trigger is added to auth.users, so it does not interfere with other apps in the same project.
-- Security model: the browser uses the public anon key, so EVERY rule is enforced here by
-- row level security and security-definer functions, never by the page.

create table public.lms_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  email text not null,
  role text not null default 'student' check (role in ('student','instructor','admin')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.lms_courses (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 90),
  subtitle text not null default '', description text not null default '',
  category text not null default 'General', level text not null default 'Beginner',
  emoji text not null default '📘', color text not null default '#4338ca' check (color ~ '^#[0-9a-fA-F]{6}$'),
  instructor_id uuid not null references public.lms_profiles(id),
  published boolean not null default false,
  pass_mark int not null default 60 check (pass_mark between 1 and 100),
  created_at timestamptz not null default now()
);
create table public.lms_modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.lms_courses(id) on delete cascade,
  title text not null, position int not null default 0,
  unique (id, course_id)
);
create table public.lms_items (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null, course_id uuid not null,
  type text not null check (type in ('lesson','quiz','assignment')),
  title text not null, body text not null default '', video_url text not null default '',
  minutes int not null default 5, points int not null default 100 check (points between 1 and 1000),
  attempts int not null default 3 check (attempts between 1 and 20),
  questions jsonb not null default '[]',          -- question text and options only, never the answers
  position int not null default 0,
  due_on date,
  unique (id, course_id),
  foreign key (module_id, course_id) references public.lms_modules(id, course_id) on delete cascade
);
create table public.lms_quiz_keys (                -- correct answers: readable by teachers only
  item_id uuid primary key, course_id uuid not null,
  key jsonb not null default '{}',                 -- { question_id: { "answer": [0], "explain": "" } }
  foreign key (item_id, course_id) references public.lms_items(id, course_id) on delete cascade
);
create table public.lms_enrollments (
  user_id uuid not null references public.lms_profiles(id) on delete cascade,
  course_id uuid not null references public.lms_courses(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, course_id)
);
create table public.lms_progress (
  user_id uuid not null references public.lms_profiles(id) on delete cascade,
  item_id uuid not null, course_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, item_id),
  foreign key (item_id, course_id) references public.lms_items(id, course_id) on delete cascade
);
create table public.lms_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.lms_profiles(id) on delete cascade,
  item_id uuid not null, course_id uuid not null,
  score int not null, correct int not null, total int not null, answers jsonb not null,
  created_at timestamptz not null default now(),
  foreign key (item_id, course_id) references public.lms_items(id, course_id) on delete cascade
);
create table public.lms_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.lms_profiles(id) on delete cascade,
  item_id uuid not null, course_id uuid not null,
  text text not null check (char_length(text) between 1 and 8000),
  grade numeric, feedback text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, item_id),
  foreign key (item_id, course_id) references public.lms_items(id, course_id) on delete cascade
);
create table public.lms_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.lms_profiles(id) on delete cascade,
  item_id uuid not null, course_id uuid not null,
  text text not null check (char_length(text) between 1 and 1000),
  created_at timestamptz not null default now(),
  foreign key (item_id, course_id) references public.lms_items(id, course_id) on delete cascade
);
create table public.lms_announcements (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.lms_courses(id) on delete cascade,
  user_id uuid not null references public.lms_profiles(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 600),
  created_at timestamptz not null default now()
);

create table public.lms_notes (                    -- private notes and bookmarks
  user_id uuid not null references public.lms_profiles(id) on delete cascade,
  item_id uuid not null, course_id uuid not null,
  text text not null default '' check (char_length(text) <= 4000),
  bookmarked boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, item_id),
  foreign key (item_id, course_id) references public.lms_items(id, course_id) on delete cascade
);

-- ---------- helper functions ----------
create function public.lms_role() returns text language sql stable security definer set search_path = public as
$$ select role from lms_profiles where id = auth.uid() and active $$;
create function public.lms_teaches(c uuid) returns boolean language sql stable security definer set search_path = public as
$$ select coalesce(lms_role() = 'admin' or (lms_role() = 'instructor' and exists (select 1 from lms_courses where id = c and instructor_id = auth.uid())), false) $$;
create function public.lms_enrolled(c uuid) returns boolean language sql stable security definer set search_path = public as
$$ select lms_role() is not null and exists (select 1 from lms_enrollments where course_id = c and user_id = auth.uid()) $$;
create function public.lms_visible(c uuid) returns boolean language sql stable security definer set search_path = public as
$$ select lms_role() is not null and (lms_teaches(c) or exists (select 1 from lms_courses where id = c and published)) $$;

-- ---------- row level security ----------
alter table public.lms_profiles enable row level security;
alter table public.lms_courses enable row level security;
alter table public.lms_modules enable row level security;
alter table public.lms_items enable row level security;
alter table public.lms_quiz_keys enable row level security;
alter table public.lms_enrollments enable row level security;
alter table public.lms_progress enable row level security;
alter table public.lms_attempts enable row level security;
alter table public.lms_submissions enable row level security;
alter table public.lms_posts enable row level security;
alter table public.lms_announcements enable row level security;
alter table public.lms_notes enable row level security;

-- profiles: no direct writes at all (see the functions below)
create policy p_sel on public.lms_profiles for select to authenticated using (id = auth.uid() or lms_role() = 'admin');

create policy c_sel on public.lms_courses for select to authenticated using (lms_role() is not null and (published or lms_teaches(id) or (instructor_id = auth.uid() and lms_role() = 'instructor')));
create policy c_ins on public.lms_courses for insert to authenticated with check (lms_role() = 'admin' or (lms_role() = 'instructor' and instructor_id = auth.uid()));
create policy c_upd on public.lms_courses for update to authenticated using (lms_teaches(id)) with check (lms_role() = 'admin' or (lms_role() = 'instructor' and instructor_id = auth.uid()));
create policy c_del on public.lms_courses for delete to authenticated using (lms_teaches(id));

create policy m_sel on public.lms_modules for select to authenticated using (lms_visible(course_id));
create policy m_all on public.lms_modules for all to authenticated using (lms_teaches(course_id)) with check (lms_teaches(course_id));
create policy i_sel on public.lms_items for select to authenticated using (lms_visible(course_id));
create policy i_all on public.lms_items for all to authenticated using (lms_teaches(course_id)) with check (lms_teaches(course_id));
create policy k_all on public.lms_quiz_keys for all to authenticated using (lms_teaches(course_id)) with check (lms_teaches(course_id));

create policy e_sel on public.lms_enrollments for select to authenticated using ((user_id = auth.uid() and lms_role() is not null) or lms_teaches(course_id));
create policy e_ins on public.lms_enrollments for insert to authenticated with check (user_id = auth.uid() and lms_role() = 'student' and exists (select 1 from lms_courses where id = course_id and published));
create policy e_del on public.lms_enrollments for delete to authenticated using ((user_id = auth.uid() and lms_role() is not null) or lms_teaches(course_id));

create policy g_sel on public.lms_progress for select to authenticated using ((user_id = auth.uid() and lms_role() is not null) or lms_teaches(course_id));
create policy g_ins on public.lms_progress for insert to authenticated with check (user_id = auth.uid() and lms_enrolled(course_id) and exists (select 1 from lms_items where id = item_id and type = 'lesson'));
create policy g_del on public.lms_progress for delete to authenticated using (user_id = auth.uid() and lms_role() is not null);

-- attempts and submissions: read only; they are written by the functions below
create policy a_sel on public.lms_attempts for select to authenticated using ((user_id = auth.uid() and lms_role() is not null) or lms_teaches(course_id));
create policy s_sel on public.lms_submissions for select to authenticated using ((user_id = auth.uid() and lms_role() is not null) or lms_teaches(course_id));

create policy o_sel on public.lms_posts for select to authenticated using (lms_enrolled(course_id) or lms_teaches(course_id));
create policy o_ins on public.lms_posts for insert to authenticated with check (user_id = auth.uid() and (lms_enrolled(course_id) or lms_teaches(course_id)));
create policy o_del on public.lms_posts for delete to authenticated using ((user_id = auth.uid() and lms_role() is not null) or lms_teaches(course_id));
create policy n_sel on public.lms_announcements for select to authenticated using (lms_enrolled(course_id) or lms_teaches(course_id));
create policy n_ins on public.lms_announcements for insert to authenticated with check (user_id = auth.uid() and lms_teaches(course_id));
create policy n_del on public.lms_announcements for delete to authenticated using (lms_teaches(course_id));

-- notes are private: not even teachers or admins can read them through the app
create policy t_all on public.lms_notes for all to authenticated
  using (user_id = auth.uid() and lms_role() is not null)
  with check (user_id = auth.uid() and (lms_enrolled(course_id) or lms_teaches(course_id)));

-- ---------- functions the page calls ----------
-- Creates the caller's LMS profile on first sign-in. The role is always 'student'.
create function public.lms_join(p_name text) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  insert into lms_profiles (id, name, email)
  select u.id, left(coalesce(nullif(trim(p_name), ''), split_part(u.email, '@', 1)), 60), u.email from auth.users u where u.id = auth.uid()
  on conflict (id) do nothing;
end $$;

-- Names the caller is allowed to see. Email only for admins, yourself, and your own learners.
create function public.lms_directory() returns table (id uuid, name text, role text, email text, active boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.name, p.role,
    case when p.id = auth.uid() or lms_role() = 'admin' or exists (select 1 from lms_enrollments e where e.user_id = p.id and lms_teaches(e.course_id)) then p.email else '' end,
    p.active
  from lms_profiles p
  where lms_role() is not null and (
    p.id = auth.uid() or lms_role() = 'admin' or p.role <> 'student'
    or exists (select 1 from lms_enrollments e where e.user_id = p.id and (lms_teaches(e.course_id) or lms_enrolled(e.course_id))))
$$;

create function public.lms_set_name(p_name text) returns void language sql security definer set search_path = public as
$$ update lms_profiles set name = left(trim(p_name), 60) where id = auth.uid() and active and trim(p_name) <> '' $$;

create function public.lms_admin_set(p_user uuid, p_role text, p_active boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if lms_role() is distinct from 'admin' then raise exception 'Admins only'; end if;
  if p_user = auth.uid() then raise exception 'You cannot change your own role or status'; end if;
  update lms_profiles set role = p_role, active = p_active where id = p_user;
end $$;

-- Grades on the server so students never receive the answers before they have earned them.
create function public.lms_submit_quiz(p_item uuid, p_answers jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare it lms_items; k jsonb; q jsonb; picked jsonb; want jsonb; n_ok int := 0; n int := 0; used int; sc int; pm int;
begin
  select * into it from lms_items where id = p_item and type = 'quiz';
  if it.id is null then raise exception 'Quiz not found'; end if;
  if lms_role() is distinct from 'student' or not lms_enrolled(it.course_id) then raise exception 'Enrol in the course first'; end if;
  perform pg_advisory_xact_lock(hashtext(auth.uid()::text || p_item::text));   -- stops parallel submits beating the limit
  select count(*) into used from lms_attempts where user_id = auth.uid() and item_id = p_item;
  if used >= it.attempts then raise exception 'No attempts left'; end if;
  select key into k from lms_quiz_keys where item_id = p_item;
  for q in select * from jsonb_array_elements(it.questions) loop
    n := n + 1;
    picked := coalesce(p_answers -> (q ->> 'id'), '[]'::jsonb);
    want := k -> (q ->> 'id') -> 'answer';
    if jsonb_typeof(picked) = 'array' and want is not null and picked @> want and want @> picked then n_ok := n_ok + 1; end if;
  end loop;
  if n = 0 then raise exception 'This quiz has no questions'; end if;
  sc := round(100.0 * n_ok / n);
  insert into lms_attempts (user_id, item_id, course_id, score, correct, total, answers) values (auth.uid(), p_item, it.course_id, sc, n_ok, n, p_answers);
  select pass_mark into pm from lms_courses where id = it.course_id;
  return jsonb_build_object('score', sc, 'correct', n_ok, 'total', n, 'key', case when sc >= pm or used + 1 >= it.attempts then k end);
end $$;

create function public.lms_submit_assignment(p_item uuid, p_text text) returns void language plpgsql security definer set search_path = public as $$
declare it lms_items;
begin
  select * into it from lms_items where id = p_item and type = 'assignment';
  if it.id is null then raise exception 'Assignment not found'; end if;
  if lms_role() is distinct from 'student' or not lms_enrolled(it.course_id) then raise exception 'Enrol in the course first'; end if;
  insert into lms_submissions (user_id, item_id, course_id, text) values (auth.uid(), p_item, it.course_id, p_text)
  on conflict (user_id, item_id) do update set text = excluded.text, grade = null, feedback = '', created_at = now();
end $$;

create function public.lms_grade(p_submission uuid, p_grade numeric, p_feedback text) returns void language plpgsql security definer set search_path = public as $$
declare s lms_submissions; pts int;
begin
  select * into s from lms_submissions where id = p_submission;
  if s.id is null or not lms_teaches(s.course_id) then raise exception 'You cannot grade this'; end if;
  select points into pts from lms_items where id = s.item_id;
  if p_grade is null or p_grade < 0 or p_grade > pts then raise exception 'Grade must be between 0 and %', pts; end if;
  update lms_submissions set grade = p_grade, feedback = left(coalesce(p_feedback, ''), 600) where id = p_submission;
end $$;

-- ---------- privileges: signed-out visitors get nothing; signed-in users get only these (row rules still apply) ----------
revoke all on public.lms_profiles, public.lms_courses, public.lms_modules, public.lms_items, public.lms_quiz_keys, public.lms_enrollments,
  public.lms_progress, public.lms_attempts, public.lms_submissions, public.lms_posts, public.lms_announcements, public.lms_notes from anon, authenticated;
grant select, insert, update, delete on public.lms_profiles, public.lms_courses, public.lms_modules, public.lms_items, public.lms_quiz_keys, public.lms_enrollments,
  public.lms_progress, public.lms_attempts, public.lms_submissions, public.lms_posts, public.lms_announcements, public.lms_notes to authenticated;
revoke execute on function public.lms_role(), public.lms_teaches(uuid), public.lms_enrolled(uuid), public.lms_visible(uuid), public.lms_join(text), public.lms_directory(),
  public.lms_set_name(text), public.lms_admin_set(uuid, text, boolean), public.lms_submit_quiz(uuid, jsonb), public.lms_submit_assignment(uuid, text), public.lms_grade(uuid, numeric, text) from public, anon;
grant execute on function public.lms_role(), public.lms_teaches(uuid), public.lms_enrolled(uuid), public.lms_visible(uuid), public.lms_join(text), public.lms_directory(),
  public.lms_set_name(text), public.lms_admin_set(uuid, text, boolean), public.lms_submit_quiz(uuid, jsonb), public.lms_submit_assignment(uuid, text), public.lms_grade(uuid, numeric, text) to authenticated;

-- ---------- make yourself the first admin ----------
-- 1) Register in the app with your email.  2) Then run (with your email):
--    update public.lms_profiles set role = 'admin' where email = 'you@example.com';
