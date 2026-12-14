-- =====================================================================
-- Blue Whale Challenge – analytics schema for Supabase (PostgreSQL 15+)
--
-- Security model
--   * All tables have RLS enabled and NO policies: the anon/authenticated
--     roles can neither read nor write them directly.
--   * Visitors (role anon) may only EXECUTE four SECURITY DEFINER functions:
--       bwq_start_session, bwq_submit_answer, bwq_complete_session, bwq_log_event
--     They validate input, compute the score on the server and are idempotent.
--   * Admins are Supabase Auth users listed in public.quiz_admins. The
--     bwq_admin_* functions are granted to "authenticated" only and check
--     membership server-side (bwq_private.is_admin()).
--   * Timestamps are server-generated (now()) and stored in UTC (timestamptz).
--   * No IP address is stored. Rate limiting uses a salted SHA-256 hash that
--     changes every day; the salt and buckets are deleted after 2 days.
-- =====================================================================

create schema if not exists bwq_private;
revoke all on schema bwq_private from public;

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------

create table public.quiz_versions (
  quiz_version   text primary key,
  question_count smallint not null check (question_count between 1 and 50),
  max_score      integer  not null check (max_score > 0),
  created_at     timestamptz not null default now()
);

-- One row per question per quiz version. A changed reference value gets a new
-- question_version and a new quiz_version; old rows stay for history.
create table public.quiz_questions (
  quiz_version     text     not null references public.quiz_versions (quiz_version),
  position         smallint not null check (position between 1 and 50),
  question_id      text     not null check (question_id ~ '^[a-z0-9-]{3,40}$'),
  question_version integer  not null check (question_version >= 1),
  reference_value  numeric  not null check (reference_value > 0),
  range_min        numeric,
  range_max        numeric,
  unit             text     not null,
  evidence_type    text     not null,
  created_at       timestamptz not null default now(),
  primary key (quiz_version, position),
  unique (quiz_version, question_id),
  check ((range_min is null) = (range_max is null)),
  check (range_min is null or (range_min <= reference_value and reference_value <= range_max))
);

create table public.quiz_sessions (
  id                 uuid primary key,
  quiz_version       text not null references public.quiz_versions (quiz_version),
  started_at         timestamptz not null default now(),
  last_activity_at   timestamptz not null default now(),
  completed_at       timestamptz,
  status             text not null default 'started' check (status in ('started', 'completed')),
  total_score        integer not null default 0 check (total_score >= 0),
  overall_accuracy   numeric(5, 2) check (overall_accuracy between 0 and 100),
  answered_questions smallint not null default 0 check (answered_questions >= 0),
  duration_seconds   integer check (duration_seconds >= 0),
  device_category    text check (device_category in ('mobile', 'tablet', 'desktop')),
  language           text not null check (language in ('en', 'de')),
  check ((status = 'completed') = (completed_at is not null))
);
create index quiz_sessions_started_at_idx on public.quiz_sessions (started_at);
create index quiz_sessions_status_started_idx on public.quiz_sessions (status, started_at);
create index quiz_sessions_completed_at_idx on public.quiz_sessions (completed_at) where completed_at is not null;

create table public.quiz_answers (
  id                          uuid primary key default gen_random_uuid(),
  session_id                  uuid not null references public.quiz_sessions (id) on delete cascade,
  question_id                 text not null,
  question_version            integer not null,
  question_position           smallint not null,
  guess                       numeric not null check (guess >= 0 and guess <= 1000000000),
  reference_value             numeric not null check (reference_value > 0),
  unit                        text not null,
  points                      smallint not null check (points between 0 and 100),
  signed_percentage_deviation numeric not null,
  answered_at                 timestamptz not null default now(),
  time_to_answer_seconds      integer check (time_to_answer_seconds between 0 and 3600),
  language                    text check (language in ('en', 'de')),
  unique (session_id, question_id),
  unique (session_id, question_position)
);
create index quiz_answers_question_idx on public.quiz_answers (question_id, question_version);
create index quiz_answers_answered_at_idx on public.quiz_answers (answered_at);

create table public.quiz_events (
  id         uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.quiz_sessions (id) on delete cascade,
  event_type text not null check (event_type in (
    'quiz_started', 'answer_submitted', 'quiz_completed',
    'quiz_restarted', 'results_shared', 'expedition_cta_clicked')),
  created_at timestamptz not null default now(),
  metadata   jsonb not null default '{}'::jsonb
    check (jsonb_typeof(metadata) = 'object' and length(metadata::text) <= 400)
);
create index quiz_events_type_created_idx on public.quiz_events (event_type, created_at);
create index quiz_events_session_idx on public.quiz_events (session_id);

create table public.quiz_admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  note       text,
  created_at timestamptz not null default now()
);

create table public.quiz_settings (
  key   text primary key,
  value text not null
);
insert into public.quiz_settings (key, value) values
  ('retention_months', '12'),   -- individual sessions/answers/events older than this are deleted
  ('abandon_minutes', '30');    -- unfinished session without activity for this long = abandoned

create table bwq_private.rate_limits (
  bucket       text not null,
  window_start timestamptz not null,
  hits         integer not null default 0,
  primary key (bucket, window_start)
);

create table bwq_private.salts (
  day  date primary key,
  salt text not null
);

-- RLS on, no policies: nothing is readable or writable through the API directly.
alter table public.quiz_versions  enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.quiz_sessions  enable row level security;
alter table public.quiz_answers   enable row level security;
alter table public.quiz_events    enable row level security;
alter table public.quiz_admins    enable row level security;
alter table public.quiz_settings  enable row level security;

revoke all on public.quiz_versions, public.quiz_questions, public.quiz_sessions,
  public.quiz_answers, public.quiz_events, public.quiz_admins, public.quiz_settings
  from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Seed: quiz version bwq-2026.1 (must match assets/quiz/bwq-questions.js;
-- tests/quiz/questions.test.mjs compares both)
-- ---------------------------------------------------------------------
insert into public.quiz_versions (quiz_version, question_count, max_score) values ('bwq-2026.1', 9, 900);
insert into public.quiz_questions
  (quiz_version, position, question_id, question_version, reference_value, range_min, range_max, unit, evidence_type) values
  ('bwq-2026.1', 1, 'bwq-giant',        1, 24.4,  null, null, 'm',      'pygmy-documented'),
  ('bwq-2026.1', 2, 'bwq-calf-length',  1, 6.25,  6,    6.5,  'm',      'pygmy-estimate'),
  ('bwq-2026.1', 3, 'bwq-milk',         1, 200,   null, null, 'l',      'general-estimate'),
  ('bwq-2026.1', 4, 'bwq-lifespan',     1, 85,    80,   90,   'years',  'general-estimate'),
  ('bwq-2026.1', 5, 'bwq-brain',        1, 6.8,   null, null, 'kg',     'general-anatomy'),
  ('bwq-2026.1', 6, 'bwq-tongue',       1, 2600,  null, null, 'kg',     'pygmy-measured'),
  ('bwq-2026.1', 7, 'bwq-gulp',         1, 60000, null, null, 'l',      'model'),
  ('bwq-2026.1', 8, 'bwq-weaning',      1, 7,     null, null, 'months', 'general-estimate'),
  ('bwq-2026.1', 9, 'bwq-energy',       1, 125,   null, null, 'days',   'model');

-- ---------------------------------------------------------------------
-- Private helpers (schema not exposed through the API)
-- ---------------------------------------------------------------------

-- Same formula as scoreGuess() in assets/quiz/bwq-core.js
create function bwq_private.score(p_guess numeric, p_reference numeric)
returns integer language sql immutable strict
set search_path = pg_catalog
as $$
  select case when p_guess <= 0 then 0
              else round(100 * least(p_guess / p_reference, p_reference / p_guess))::integer end
$$;

create function bwq_private.setting(p_key text)
returns text language sql stable
set search_path = pg_catalog, public
as $$ select value from public.quiz_settings where key = p_key $$;

create function bwq_private.fail(p_code text, p_message text)
returns void language plpgsql
as $$ begin raise exception using errcode = p_code, message = p_message; end $$;

-- Hash of the client address with a salt that rotates daily. Never stored raw.
create function bwq_private.client_bucket()
returns text language plpgsql volatile
set search_path = pg_catalog, bwq_private
as $$
declare
  h json;
  ip text;
  s text;
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    h := null;
  end;
  ip := coalesce(
    nullif(trim(split_part(h ->> 'x-forwarded-for', ',', 1)), ''),
    nullif(h ->> 'cf-connecting-ip', ''),
    nullif(h ->> 'x-real-ip', ''),
    'unknown');
  select salt into s from bwq_private.salts where day = current_date;
  if s is null then
    insert into bwq_private.salts (day, salt) values (current_date, gen_random_uuid()::text || gen_random_uuid()::text)
      on conflict (day) do nothing;
    select salt into s from bwq_private.salts where day = current_date;
  end if;
  return encode(sha256(convert_to(ip || '|' || s, 'UTF8')), 'hex');
end $$;

-- Raises SQLSTATE PT429 (PostgREST answers HTTP 429) when over the limit.
create function bwq_private.rate_limit(p_kind text, p_limit integer, p_window interval)
returns void language plpgsql volatile
set search_path = pg_catalog, bwq_private
as $$
declare
  v_hits integer;
  v_window timestamptz := date_bin(p_window, now(), timestamptz '2000-01-01 00:00:00+00');
begin
  insert into bwq_private.rate_limits as r (bucket, window_start, hits)
    values (p_kind || ':' || bwq_private.client_bucket(), v_window, 1)
    on conflict (bucket, window_start) do update set hits = r.hits + 1
    returning hits into v_hits;
  if v_hits > p_limit then
    raise exception using errcode = 'PT429', message = 'rate_limited';
  end if;
end $$;

create function bwq_private.is_admin()
returns boolean language sql stable security definer
set search_path = pg_catalog, public
as $$ select exists (select 1 from public.quiz_admins where user_id = auth.uid()) $$;

create function bwq_private.require_admin()
returns void language plpgsql stable
set search_path = pg_catalog, bwq_private
as $$
begin
  if not bwq_private.is_admin() then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
end $$;

-- local calendar day -> UTC instant of its midnight
create function bwq_private.day_start(p_day date, p_tz text)
returns timestamptz language sql stable
set search_path = pg_catalog
as $$ select (p_day::timestamp) at time zone p_tz $$;

-- ---------------------------------------------------------------------
-- Public API (role anon)
-- ---------------------------------------------------------------------

create function public.bwq_start_session(
  p_session_id uuid,
  p_quiz_version text,
  p_language text,
  p_device_category text default null)
returns jsonb language plpgsql volatile security definer
set search_path = pg_catalog, public, bwq_private
as $$
begin
  if p_session_id is null then perform bwq_private.fail('22023', 'session_id_required'); end if;
  if exists (select 1 from public.quiz_sessions where id = p_session_id) then
    return jsonb_build_object('ok', true, 'duplicate', true);   -- idempotent retry
  end if;
  if p_language is null or p_language not in ('en', 'de') then perform bwq_private.fail('22023', 'invalid_language'); end if;
  if p_device_category is not null and p_device_category not in ('mobile', 'tablet', 'desktop') then
    perform bwq_private.fail('22023', 'invalid_device_category');
  end if;
  if not exists (select 1 from public.quiz_versions where quiz_version = p_quiz_version) then
    perform bwq_private.fail('22023', 'unknown_quiz_version');
  end if;

  perform bwq_private.rate_limit('start', 30, interval '1 hour');

  insert into public.quiz_sessions (id, quiz_version, language, device_category)
    values (p_session_id, p_quiz_version, p_language, p_device_category)
    on conflict (id) do nothing;
  insert into public.quiz_events (session_id, event_type) values (p_session_id, 'quiz_started');

  -- light housekeeping for the rate limiter
  if random() < 0.02 then
    delete from bwq_private.rate_limits where window_start < now() - interval '1 day';
    delete from bwq_private.salts where day < current_date - 1;
  end if;
  return jsonb_build_object('ok', true, 'duplicate', false);
end $$;

create function public.bwq_submit_answer(
  p_session_id uuid,
  p_question_id text,
  p_question_version integer,
  p_position integer,
  p_guess numeric,
  p_time_to_answer_seconds integer default null,
  p_language text default null)
returns jsonb language plpgsql volatile security definer
set search_path = pg_catalog, public, bwq_private
as $$
declare
  s public.quiz_sessions%rowtype;
  qq public.quiz_questions%rowtype;
  existing public.quiz_answers%rowtype;
  v_points integer;
  v_dev numeric;
begin
  select * into s from public.quiz_sessions where id = p_session_id for update;
  if not found then perform bwq_private.fail('22023', 'unknown_session'); end if;

  -- idempotent: the same answer arriving twice returns the stored result
  select * into existing from public.quiz_answers where session_id = p_session_id and question_id = p_question_id;
  if found then
    return jsonb_build_object('ok', true, 'duplicate', true, 'points', existing.points,
      'total_score', s.total_score);
  end if;

  if s.status = 'completed' then perform bwq_private.fail('PT409', 'session_completed'); end if;
  if p_guess is null or p_guess < 0 or p_guess > 1000000000 then perform bwq_private.fail('22023', 'invalid_guess'); end if;
  if p_language is not null and p_language not in ('en', 'de') then perform bwq_private.fail('22023', 'invalid_language'); end if;

  select * into qq from public.quiz_questions where quiz_version = s.quiz_version and question_id = p_question_id;
  if not found then perform bwq_private.fail('22023', 'unknown_question'); end if;
  if qq.position <> p_position or qq.question_version <> p_question_version then
    perform bwq_private.fail('22023', 'question_mismatch');
  end if;
  if p_position <> s.answered_questions + 1 then perform bwq_private.fail('PT409', 'out_of_order'); end if;

  v_points := bwq_private.score(p_guess, qq.reference_value);
  v_dev := round((p_guess - qq.reference_value) / qq.reference_value * 100, 4);

  insert into public.quiz_answers (session_id, question_id, question_version, question_position, guess,
      reference_value, unit, points, signed_percentage_deviation, time_to_answer_seconds, language)
    values (p_session_id, qq.question_id, qq.question_version, qq.position, p_guess,
      qq.reference_value, qq.unit, v_points, v_dev,
      case when p_time_to_answer_seconds is null then null else least(greatest(p_time_to_answer_seconds, 0), 3600) end,
      coalesce(p_language, s.language));

  update public.quiz_sessions
     set answered_questions = answered_questions + 1,
         total_score = total_score + v_points,
         last_activity_at = now()
   where id = p_session_id;

  insert into public.quiz_events (session_id, event_type, metadata)
    values (p_session_id, 'answer_submitted', jsonb_build_object('question_id', qq.question_id, 'position', qq.position));

  return jsonb_build_object('ok', true, 'duplicate', false, 'points', v_points,
    'signed_percentage_deviation', v_dev, 'total_score', s.total_score + v_points);
end $$;

create function public.bwq_complete_session(p_session_id uuid)
returns jsonb language plpgsql volatile security definer
set search_path = pg_catalog, public, bwq_private
as $$
declare
  s public.quiz_sessions%rowtype;
  v public.quiz_versions%rowtype;
begin
  select * into s from public.quiz_sessions where id = p_session_id for update;
  if not found then perform bwq_private.fail('22023', 'unknown_session'); end if;
  if s.status = 'completed' then
    return jsonb_build_object('ok', true, 'duplicate', true, 'total_score', s.total_score);
  end if;
  select * into v from public.quiz_versions where quiz_version = s.quiz_version;
  if s.answered_questions < v.question_count then perform bwq_private.fail('PT409', 'session_incomplete'); end if;

  update public.quiz_sessions
     set status = 'completed',
         completed_at = now(),
         last_activity_at = now(),
         duration_seconds = greatest(0, round(extract(epoch from now() - started_at)))::integer,
         overall_accuracy = round(total_score::numeric / v.max_score * 100, 2)
   where id = p_session_id;
  insert into public.quiz_events (session_id, event_type) values (p_session_id, 'quiz_completed');
  return jsonb_build_object('ok', true, 'duplicate', false, 'total_score', s.total_score);
end $$;

create function public.bwq_log_event(
  p_session_id uuid,
  p_event_type text,
  p_metadata jsonb default '{}'::jsonb,
  p_event_id uuid default null)
returns jsonb language plpgsql volatile security definer
set search_path = pg_catalog, public, bwq_private
as $$
declare
  v_count integer;
begin
  if p_event_type is null or p_event_type not in ('quiz_restarted', 'results_shared', 'expedition_cta_clicked') then
    perform bwq_private.fail('22023', 'event_not_allowed');
  end if;
  if p_metadata is null then p_metadata := '{}'::jsonb; end if;
  if jsonb_typeof(p_metadata) <> 'object' or length(p_metadata::text) > 400 then
    perform bwq_private.fail('22023', 'invalid_metadata');
  end if;
  if not exists (select 1 from public.quiz_sessions where id = p_session_id) then
    perform bwq_private.fail('22023', 'unknown_session');
  end if;
  if p_event_id is not null and exists (select 1 from public.quiz_events where id = p_event_id) then
    return jsonb_build_object('ok', true, 'duplicate', true);
  end if;
  select count(*) into v_count from public.quiz_events
   where session_id = p_session_id and event_type in ('quiz_restarted', 'results_shared', 'expedition_cta_clicked');
  if v_count >= 30 then
    return jsonb_build_object('ok', false, 'reason', 'event_limit');
  end if;
  insert into public.quiz_events (id, session_id, event_type, metadata)
    values (coalesce(p_event_id, gen_random_uuid()), p_session_id, p_event_type, p_metadata)
    on conflict (id) do nothing;
  update public.quiz_sessions set last_activity_at = now() where id = p_session_id;
  return jsonb_build_object('ok', true, 'duplicate', false);
end $$;

-- ---------------------------------------------------------------------
-- Admin API (role authenticated + row in quiz_admins)
-- Dates are local calendar days in p_tz (inclusive); null = unbounded.
-- ---------------------------------------------------------------------

create function public.bwq_admin_is_admin()
returns boolean language sql stable security definer
set search_path = pg_catalog, public, bwq_private
as $$ select bwq_private.is_admin() $$;

create function public.bwq_admin_dashboard(
  p_from date default null,
  p_to date default null,
  p_tz text default 'Europe/Berlin',
  p_language text default null)
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public, bwq_private
as $$
declare
  v_from timestamptz;
  v_to timestamptz;
  v_abandon interval;
  v_today date;
  r jsonb;
begin
  perform bwq_private.require_admin();
  if not exists (select 1 from pg_timezone_names where name = p_tz) then
    perform bwq_private.fail('22023', 'invalid_timezone');
  end if;
  if p_language is not null and p_language not in ('en', 'de') then perform bwq_private.fail('22023', 'invalid_language'); end if;
  v_from := case when p_from is null then '-infinity'::timestamptz else bwq_private.day_start(p_from, p_tz) end;
  v_to := case when p_to is null then 'infinity'::timestamptz else bwq_private.day_start(p_to + 1, p_tz) end;
  v_abandon := (bwq_private.setting('abandon_minutes') || ' minutes')::interval;
  v_today := (now() at time zone p_tz)::date;

  with
  lang_s as (
    select * from public.quiz_sessions where p_language is null or language = p_language
  ),
  sess as (
    select * from lang_s where started_at >= v_from and started_at < v_to
  ),
  ans as (
    select a.* from public.quiz_answers a join sess s on s.id = a.session_id
  ),
  ev as (
    select e.* from public.quiz_events e join sess s on s.id = e.session_id
  ),
  kpi as (
    select jsonb_build_object(
      'starts_today', (select count(*) from lang_s where (started_at at time zone p_tz)::date = v_today),
      'completed_today', (select count(*) from lang_s where completed_at is not null and (completed_at at time zone p_tz)::date = v_today),
      'starts_7d', (select count(*) from lang_s where started_at >= now() - interval '7 days'),
      'starts_30d', (select count(*) from lang_s where started_at >= now() - interval '30 days'),
      'sessions', (select count(*) from sess),
      'completed', (select count(*) from sess where status = 'completed'),
      'active', (select count(*) from sess where status = 'started' and last_activity_at >= now() - v_abandon),
      'abandoned', (select count(*) from sess where status = 'started' and last_activity_at < now() - v_abandon),
      'completion_rate', (select case when count(*) = 0 then null
                            else round(100.0 * count(*) filter (where status = 'completed') / count(*), 1) end from sess),
      'avg_accuracy', (select round(avg(overall_accuracy), 1) from sess where status = 'completed'),
      'median_accuracy', (select round(percentile_cont(0.5) within group (order by overall_accuracy)::numeric, 1) from sess where status = 'completed'),
      'avg_score', (select round(avg(total_score), 0) from sess where status = 'completed'),
      'avg_duration_seconds', (select round(avg(duration_seconds)) from sess where status = 'completed'),
      'median_duration_seconds', (select round(percentile_cont(0.5) within group (order by duration_seconds)::numeric) from sess where status = 'completed'),
      'cta_clicks', (select count(*) from ev where event_type = 'expedition_cta_clicked'),
      'cta_sessions_completed', (select count(distinct e.session_id) from ev e join sess s on s.id = e.session_id
                                  where e.event_type = 'expedition_cta_clicked' and s.status = 'completed'),
      'shares', (select count(*) from ev where event_type = 'results_shared'),
      'restarts', (select count(*) from ev where event_type = 'quiz_restarted'),
      'by_language', (select coalesce(jsonb_object_agg(language, n), '{}'::jsonb) from (select language, count(*) n from sess group by language) x),
      'by_device', (select coalesce(jsonb_object_agg(coalesce(device_category, 'unknown'), n), '{}'::jsonb) from (select device_category, count(*) n from sess group by device_category) x)
    ) as j
  ),
  bounds as (
    select coalesce(p_from, (select min((started_at at time zone p_tz)::date) from sess), v_today) as d0,
           coalesce(p_to, v_today) as d1
  ),
  days as (
    select d::date as day
    from bounds, generate_series(bounds.d0::timestamp, least(bounds.d1, bounds.d0 + 3660)::timestamp, interval '1 day') d
  ),
  daily as (
    select coalesce(jsonb_agg(jsonb_build_object(
      'day', days.day,
      'starts', (select count(*) from sess where (started_at at time zone p_tz)::date = days.day),
      'completions', (select count(*) from sess where completed_at is not null and (completed_at at time zone p_tz)::date = days.day),
      'cta_clicks', (select count(*) from ev where event_type = 'expedition_cta_clicked' and (created_at at time zone p_tz)::date = days.day)
    ) order by days.day), '[]'::jsonb) as j from days
  ),
  funnel as (
    select jsonb_build_object(
      'started', (select count(*) from sess),
      'answered', (select coalesce(jsonb_agg(n order by k), '[]'::jsonb) from (
          select k, (select count(*) from sess where answered_questions >= k) as n
          from generate_series(1, (select coalesce(max(question_count), 9) from public.quiz_versions)) k) f),
      'completed', (select count(*) from sess where status = 'completed')
    ) as j
  ),
  qstats as (
    select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x.position, x.question_version), '[]'::jsonb) as j from (
      select
        a.question_id,
        a.question_version,
        min(a.question_position) as position,
        min(a.unit) as unit,
        min(a.reference_value) as reference_value,
        count(*) as n,
        round(avg(a.guess), 3) as avg_guess,
        round(percentile_cont(0.5) within group (order by a.guess)::numeric, 3) as median_guess,
        min(a.guess) as min_guess,
        max(a.guess) as max_guess,
        round(avg(a.points), 1) as avg_points,
        round(percentile_cont(0.5) within group (order by abs(a.signed_percentage_deviation))::numeric, 1) as median_abs_error_pct,
        round(percentile_cont(0.5) within group (order by a.signed_percentage_deviation)::numeric, 1) as median_signed_deviation_pct,
        round(100.0 * count(*) filter (where a.guess > a.reference_value) / count(*), 1) as pct_above,
        round(100.0 * count(*) filter (where a.guess < a.reference_value) / count(*), 1) as pct_below,
        round(avg(a.time_to_answer_seconds), 1) as avg_time_to_answer_seconds,
        jsonb_build_array(
          count(*) filter (where a.guess < a.reference_value / 8),
          count(*) filter (where a.guess >= a.reference_value / 8 and a.guess < a.reference_value / 4),
          count(*) filter (where a.guess >= a.reference_value / 4 and a.guess < a.reference_value / 2),
          count(*) filter (where a.guess >= a.reference_value / 2 and a.guess < a.reference_value * 0.8),
          count(*) filter (where a.guess >= a.reference_value * 0.8 and a.guess <= a.reference_value * 1.25),
          count(*) filter (where a.guess > a.reference_value * 1.25 and a.guess <= a.reference_value * 2),
          count(*) filter (where a.guess > a.reference_value * 2 and a.guess <= a.reference_value * 4),
          count(*) filter (where a.guess > a.reference_value * 4 and a.guess <= a.reference_value * 8),
          count(*) filter (where a.guess > a.reference_value * 8)
        ) as histogram
      from ans a
      group by a.question_id, a.question_version
    ) x
  )
  select jsonb_build_object(
    'generated_at', now(),
    'timezone', p_tz,
    'from', p_from, 'to', p_to, 'language', p_language,
    'abandon_minutes', bwq_private.setting('abandon_minutes')::int,
    'kpi', (select j from kpi),
    'daily', (select j from daily),
    'funnel', (select j from funnel),
    'questions', (select j from qstats)
  ) into r;
  return r;
end $$;

create function public.bwq_admin_sessions(
  p_from date default null,
  p_to date default null,
  p_tz text default 'Europe/Berlin',
  p_language text default null,
  p_status text default null,      -- completed | active | abandoned | null
  p_limit integer default 50,
  p_offset integer default 0)
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public, bwq_private
as $$
declare
  v_from timestamptz;
  v_to timestamptz;
  v_abandon interval;
  r jsonb;
begin
  perform bwq_private.require_admin();
  if not exists (select 1 from pg_timezone_names where name = p_tz) then
    perform bwq_private.fail('22023', 'invalid_timezone');
  end if;
  v_from := case when p_from is null then '-infinity'::timestamptz else bwq_private.day_start(p_from, p_tz) end;
  v_to := case when p_to is null then 'infinity'::timestamptz else bwq_private.day_start(p_to + 1, p_tz) end;
  v_abandon := (bwq_private.setting('abandon_minutes') || ' minutes')::interval;
  p_limit := least(greatest(coalesce(p_limit, 50), 1), 50000);
  p_offset := greatest(coalesce(p_offset, 0), 0);

  with s as (
    select q.*,
      case when q.status = 'completed' then 'completed'
           when q.last_activity_at >= now() - v_abandon then 'active'
           else 'abandoned' end as derived_status
    from public.quiz_sessions q
    where q.started_at >= v_from and q.started_at < v_to
      and (p_language is null or q.language = p_language)
  ), f as (
    select * from s where p_status is null or derived_status = p_status
  )
  select jsonb_build_object(
    'total', (select count(*) from f),
    'rows', coalesce((select jsonb_agg(row_to_json(x)::jsonb) from (
      select id, quiz_version, started_at, completed_at, last_activity_at, derived_status as status,
             total_score, overall_accuracy, answered_questions, duration_seconds, device_category, language
      from f order by started_at desc limit p_limit offset p_offset) x), '[]'::jsonb)
  ) into r;
  return r;
end $$;

create function public.bwq_admin_session_detail(p_session_id uuid)
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public, bwq_private
as $$
begin
  perform bwq_private.require_admin();
  return jsonb_build_object(
    'session', (select row_to_json(s)::jsonb from public.quiz_sessions s where s.id = p_session_id),
    'answers', coalesce((select jsonb_agg(row_to_json(a)::jsonb order by a.question_position)
                          from public.quiz_answers a where a.session_id = p_session_id), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(row_to_json(e)::jsonb order by e.created_at)
                          from public.quiz_events e where e.session_id = p_session_id), '[]'::jsonb)
  );
end $$;

-- All answers of sessions in the filter (for CSV export)
create function public.bwq_admin_export_answers(
  p_from date default null,
  p_to date default null,
  p_tz text default 'Europe/Berlin',
  p_language text default null)
returns jsonb language plpgsql stable security definer
set search_path = pg_catalog, public, bwq_private
as $$
declare
  v_from timestamptz;
  v_to timestamptz;
begin
  perform bwq_private.require_admin();
  if not exists (select 1 from pg_timezone_names where name = p_tz) then
    perform bwq_private.fail('22023', 'invalid_timezone');
  end if;
  v_from := case when p_from is null then '-infinity'::timestamptz else bwq_private.day_start(p_from, p_tz) end;
  v_to := case when p_to is null then 'infinity'::timestamptz else bwq_private.day_start(p_to + 1, p_tz) end;
  return coalesce((select jsonb_agg(row_to_json(x)::jsonb) from (
    select a.id, a.session_id, s.language as session_language, a.question_id, a.question_version, a.question_position,
           a.guess, a.reference_value, a.unit, a.points, a.signed_percentage_deviation,
           a.answered_at, a.time_to_answer_seconds, a.language
    from public.quiz_answers a
    join public.quiz_sessions s on s.id = a.session_id
    where s.started_at >= v_from and s.started_at < v_to
      and (p_language is null or s.language = p_language)
    order by a.answered_at
    limit 100000) x), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------------
-- Retention (run daily via pg_cron, see docs/blue-whale-challenge.md)
-- ---------------------------------------------------------------------
create function bwq_private.purge_expired()
returns integer language plpgsql volatile
set search_path = pg_catalog, public, bwq_private
as $$
declare
  v_months integer := coalesce(bwq_private.setting('retention_months')::integer, 12);
  v_deleted integer;
begin
  delete from public.quiz_sessions where started_at < now() - make_interval(months => v_months);
  get diagnostics v_deleted = row_count;            -- answers + events cascade
  delete from bwq_private.rate_limits where window_start < now() - interval '1 day';
  delete from bwq_private.salts where day < current_date - 1;
  return v_deleted;
end $$;

-- ---------------------------------------------------------------------
-- Grants: deny by default, then allow exactly what is needed
-- ---------------------------------------------------------------------
revoke all on all functions in schema bwq_private from public, anon, authenticated;

revoke all on function
  public.bwq_start_session(uuid, text, text, text),
  public.bwq_submit_answer(uuid, text, integer, integer, numeric, integer, text),
  public.bwq_complete_session(uuid),
  public.bwq_log_event(uuid, text, jsonb, uuid),
  public.bwq_admin_is_admin(),
  public.bwq_admin_dashboard(date, date, text, text),
  public.bwq_admin_sessions(date, date, text, text, text, integer, integer),
  public.bwq_admin_session_detail(uuid),
  public.bwq_admin_export_answers(date, date, text, text)
  from public, anon, authenticated;

grant execute on function
  public.bwq_start_session(uuid, text, text, text),
  public.bwq_submit_answer(uuid, text, integer, integer, numeric, integer, text),
  public.bwq_complete_session(uuid),
  public.bwq_log_event(uuid, text, jsonb, uuid)
  to anon, authenticated;

grant execute on function
  public.bwq_admin_is_admin(),
  public.bwq_admin_dashboard(date, date, text, text),
  public.bwq_admin_sessions(date, date, text, text, text, integer, integer),
  public.bwq_admin_session_detail(uuid),
  public.bwq_admin_export_answers(date, date, text, text)
  to authenticated;
