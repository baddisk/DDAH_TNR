-- ============================================================
--  TNR 통합관리 웹앱 · Supabase 스키마 (MVP)
--  Supabase 대시보드 > SQL Editor 에 이 파일 전체를 붙여넣고 실행하세요.
--  여러 번 실행해도 안전하도록 작성했습니다. (기존 데이터는 유지)
-- ============================================================

-- ---------- 0. 기준정보 테이블 ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '',
  email text,
  role text not null default 'staff' check (role in ('admin', 'staff')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists email text;

create table if not exists public.hospitals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  default_keep_trap boolean not null default false,
  memo text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.traps (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  alias text,
  spec text,
  purchased_on date,
  status text not null default '사용 가능' check (status in
    ('사용 가능', '설치됨', '회수·운반 중', '병원 보관', '세척 중', '수리 필요', '분실', '폐기')),
  current_case_id uuid,
  current_location text default '창고',
  last_cleaned_at timestamptz,
  last_checked_at timestamptz,
  last_changed_at timestamptz not null default now(),
  memo text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.tnr_cases (
  id uuid primary key default gen_random_uuid(),
  case_no text not null unique,
  site_name text not null,
  address text,
  reporter_name text,
  reporter_phone text,
  cat_desc text,
  expected_count int,
  status text not null default '설치 예정' check (status in
    ('설치 예정', '포획 대기', '이송 대기', '병원', '방사 대기', '방사 완료', '미포획 종결', '취소')),
  assignee_id uuid references public.profiles(id),
  source_log_id uuid,
  trap_id uuid references public.traps(id),
  hospital_id uuid references public.hospitals(id),
  planned_install_at timestamptz,
  installed_at timestamptz,
  caught_at timestamptz,
  delivered_at timestamptz,
  surgery_planned_at timestamptz,
  surgery_at timestamptz,
  hospital_pickup_at timestamptz,
  release_planned_at timestamptz,
  released_at timestamptz,
  release_place text,
  trap_left_at_hospital boolean,
  cat_sex text check (cat_sex in ('수컷', '암컷', '미상')),
  neutered boolean,
  ear_tipped boolean,
  surgery_note text,
  close_reason text,
  trap_recovered_at timestamptz,
  notes text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  deleted_at timestamptz
);

alter table public.traps
  drop constraint if exists traps_current_case_fk;
alter table public.traps
  add constraint traps_current_case_fk
  foreign key (current_case_id) references public.tnr_cases(id) on delete set null;

create table if not exists public.trap_assignments (
  id uuid primary key default gen_random_uuid(),
  trap_id uuid not null references public.traps(id) on delete cascade,
  case_id uuid not null references public.tnr_cases(id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  end_reason text
);

create table if not exists public.trap_history (
  id uuid primary key default gen_random_uuid(),
  trap_id uuid not null references public.traps(id) on delete cascade,
  from_status text,
  to_status text not null,
  case_id uuid references public.tnr_cases(id) on delete set null,
  location text,
  actor_id uuid references public.profiles(id),
  memo text,
  created_at timestamptz not null default now()
);

create table if not exists public.contact_logs (
  id uuid primary key default gen_random_uuid(),
  occurred_at timestamptz not null default now(),
  channel text not null default '전화' check (channel in ('전화', '문자', '카카오톡', '방문', '기타')),
  direction text not null default '수신' check (direction in ('수신', '발신')),
  contact_name text,
  contact_phone text,
  phone_digits text,
  category text not null default '기타' check (category in
    ('TNR', '유기동물 신고', '입양·분양', '병원', '민원', '봉사·후원', '기타')),
  content text not null,
  status text not null default '미처리' check (status in ('미처리', '처리중', '완료')),
  assignee_id uuid references public.profiles(id),
  case_id uuid references public.tnr_cases(id) on delete set null,
  follow_up_at timestamptz,
  follow_up_done boolean not null default false,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

alter table public.tnr_cases
  drop constraint if exists tnr_cases_source_log_fk;
alter table public.tnr_cases
  add constraint tnr_cases_source_log_fk
  foreign key (source_log_id) references public.contact_logs(id) on delete set null;

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  type text not null check (type in
    ('포획틀 설치', '점검·수거', '미포획 철수', '병원 이송', '수술', '병원 인수', '방사',
     '포획틀 회수', '세척·소독', '후속 연락', '기타')),
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  status text not null default '예정' check (status in ('예정', '완료', '취소')),
  auto boolean not null default false,
  case_id uuid references public.tnr_cases(id) on delete cascade,
  log_id uuid references public.contact_logs(id) on delete set null,
  trap_id uuid references public.traps(id) on delete set null,
  assignee_id uuid references public.profiles(id),
  location text,
  notes text,
  completed_at timestamptz,
  completed_by uuid references public.profiles(id),
  completion_note text,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists public.daily_notes (
  id uuid primary key default gen_random_uuid(),
  note_date date not null unique,
  content text not null default '',
  updated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.app_settings (
  id int primary key default 1 check (id = 1),
  org_name text not null default '동물보호소',
  first_check_hours int not null default 4 check (first_check_hours between 1 and 72),
  withdraw_days int not null default 3 check (withdraw_days between 1 and 30),
  release_after_surgery_days int not null default 1 check (release_after_surgery_days between 0 and 30),
  morning_summary_time time not null default '08:00',
  updated_at timestamptz not null default now()
);
insert into public.app_settings (id) values (1) on conflict (id) do nothing;

create table if not exists public.case_counters (
  year int primary key,
  last_no int not null default 0
);

create table if not exists public.audit_logs (
  id bigserial primary key,
  actor_id uuid,
  table_name text not null,
  record_id uuid,
  action text not null,
  summary text,
  created_at timestamptz not null default now()
);

-- ---------- 1. 인덱스 ----------
create unique index if not exists traps_code_active_uidx on public.traps (lower(code)) where deleted_at is null;
create index if not exists traps_status_idx on public.traps (status) where deleted_at is null;
create index if not exists traps_current_case_idx on public.traps (current_case_id);

create unique index if not exists trap_assignments_open_uidx on public.trap_assignments (trap_id) where ended_at is null;
create index if not exists trap_assignments_case_idx on public.trap_assignments (case_id);
create index if not exists trap_history_trap_idx on public.trap_history (trap_id, created_at desc);

create index if not exists tnr_cases_status_idx on public.tnr_cases (status) where deleted_at is null;
create index if not exists tnr_cases_assignee_idx on public.tnr_cases (assignee_id);
create index if not exists tnr_cases_created_idx on public.tnr_cases (created_at desc);

create index if not exists contact_logs_occurred_idx on public.contact_logs (occurred_at desc);
create index if not exists contact_logs_phone_idx on public.contact_logs (phone_digits);
create index if not exists contact_logs_case_idx on public.contact_logs (case_id);
create index if not exists contact_logs_status_idx on public.contact_logs (status) where deleted_at is null;

create index if not exists events_starts_idx on public.events (starts_at);
create index if not exists events_case_idx on public.events (case_id);
create index if not exists events_trap_idx on public.events (trap_id);
create index if not exists events_status_idx on public.events (status, starts_at);

create index if not exists audit_logs_created_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_record_idx on public.audit_logs (table_name, record_id);

-- ---------- 2. 신규 가입 시 프로필 자동 생성 ----------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text := 'staff';
begin
  if not exists (select 1 from public.profiles where role = 'admin') then
    v_role := 'admin';  -- 첫 번째 계정은 자동으로 관리자
  end if;

  insert into public.profiles (id, name, email, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data->>'name', ''), split_part(coalesce(new.email, '직원'), '@', 1)),
    new.email,
    v_role
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- 3. 권한 도우미 ----------
create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.active
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.active and p.role = 'admin'
  );
$$;

create or replace function public.assert_active()
returns uuid
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception '로그인이 필요합니다.';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid and active) then
    raise exception '사용할 수 없는 계정입니다. 관리자에게 문의하세요.';
  end if;
  return v_uid;
end;
$$;

-- KST(UTC+9) 기준 "n일 뒤 hh:mm" 을 timestamptz 로 계산
create or replace function public.kst_date_at(p_ts timestamptz, p_days int, p_time time)
returns timestamptz
language sql
immutable
as $$
  select (
    (date_trunc('day', p_ts at time zone 'Asia/Seoul')
      + make_interval(days => p_days)
      + p_time) at time zone 'Asia/Seoul'
  );
$$;

-- ---------- 4. RLS ----------
alter table public.profiles enable row level security;
alter table public.hospitals enable row level security;
alter table public.traps enable row level security;
alter table public.tnr_cases enable row level security;
alter table public.trap_assignments enable row level security;
alter table public.trap_history enable row level security;
alter table public.contact_logs enable row level security;
alter table public.events enable row level security;
alter table public.daily_notes enable row level security;
alter table public.app_settings enable row level security;
alter table public.case_counters enable row level security;
alter table public.audit_logs enable row level security;

-- profiles
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated using (true);

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists profiles_admin_update on public.profiles;
create policy profiles_admin_update on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 자기 자신의 역할/활성 상태는 스스로 바꿀 수 없음 (권한 상승 방지)
create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.id = auth.uid() then
    new.role := old.role;
    new.active := old.active;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_fields on public.profiles;
create trigger profiles_protect_fields
  before update on public.profiles
  for each row execute function public.protect_profile_fields();

-- hospitals : 직원 전체 조회/수정
drop policy if exists hospitals_all on public.hospitals;
create policy hospitals_all on public.hospitals
  for all to authenticated
  using (public.is_active_user())
  with check (public.is_active_user());

-- traps : 조회는 전체, 등록/수정/삭제는 관리자 (세척은 RPC 로 직원도 가능)
drop policy if exists traps_select on public.traps;
create policy traps_select on public.traps
  for select to authenticated using (public.is_active_user());

drop policy if exists traps_admin_insert on public.traps;
create policy traps_admin_insert on public.traps
  for insert to authenticated with check (public.is_admin());

drop policy if exists traps_admin_update on public.traps;
create policy traps_admin_update on public.traps
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists traps_admin_delete on public.traps;
create policy traps_admin_delete on public.traps
  for delete to authenticated using (public.is_admin());

-- tnr_cases
drop policy if exists tnr_cases_all on public.tnr_cases;
create policy tnr_cases_all on public.tnr_cases
  for all to authenticated
  using (public.is_active_user())
  with check (public.is_active_user());

-- trap_assignments / trap_history : 조회만 직접, 기록은 RPC 가 수행
drop policy if exists trap_assignments_select on public.trap_assignments;
create policy trap_assignments_select on public.trap_assignments
  for select to authenticated using (public.is_active_user());

drop policy if exists trap_history_select on public.trap_history;
create policy trap_history_select on public.trap_history
  for select to authenticated using (public.is_active_user());

-- contact_logs / events / daily_notes
drop policy if exists contact_logs_all on public.contact_logs;
create policy contact_logs_all on public.contact_logs
  for all to authenticated
  using (public.is_active_user())
  with check (public.is_active_user());

drop policy if exists events_all on public.events;
create policy events_all on public.events
  for all to authenticated
  using (public.is_active_user())
  with check (public.is_active_user());

drop policy if exists daily_notes_all on public.daily_notes;
create policy daily_notes_all on public.daily_notes
  for all to authenticated
  using (public.is_active_user())
  with check (public.is_active_user());

-- app_settings : 조회 전체, 수정 관리자
drop policy if exists app_settings_select on public.app_settings;
create policy app_settings_select on public.app_settings
  for select to authenticated using (public.is_active_user());

drop policy if exists app_settings_admin_write on public.app_settings;
create policy app_settings_admin_write on public.app_settings
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- audit_logs : 관리자만 조회
drop policy if exists audit_logs_admin_select on public.audit_logs;
create policy audit_logs_admin_select on public.audit_logs
  for select to authenticated using (public.is_admin());

-- ---------- 5. 감사 로그 ----------
create or replace function public.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new jsonb;
  v_old jsonb;
  v_row jsonb;
  v_summary text;
begin
  if tg_op <> 'INSERT' then
    v_old := to_jsonb(old);
  end if;
  if tg_op <> 'DELETE' then
    v_new := to_jsonb(new);
  end if;
  v_row := coalesce(v_new, v_old);

  v_summary := left(concat_ws(' ',
    coalesce(v_row->>'case_no', v_row->>'code', v_row->>'site_name', v_row->>'contact_name', v_row->>'name', ''),
    coalesce(v_row->>'status', '')
  ), 200);

  insert into public.audit_logs (actor_id, table_name, record_id, action, summary)
  values (auth.uid(), tg_table_name, nullif(v_row->>'id', '')::uuid, lower(tg_op), nullif(v_summary, ''));

  return coalesce(new, old);
end;
$$;

drop trigger if exists audit_contact_logs on public.contact_logs;
create trigger audit_contact_logs after insert or update or delete on public.contact_logs
  for each row execute function public.audit_row_change();

drop trigger if exists audit_tnr_cases on public.tnr_cases;
create trigger audit_tnr_cases after insert or update or delete on public.tnr_cases
  for each row execute function public.audit_row_change();

drop trigger if exists audit_traps on public.traps;
create trigger audit_traps after insert or update or delete on public.traps
  for each row execute function public.audit_row_change();

drop trigger if exists audit_hospitals on public.hospitals;
create trigger audit_hospitals after insert or update or delete on public.hospitals
  for each row execute function public.audit_row_change();

-- updated_at 자동 갱신
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists contact_logs_touch on public.contact_logs;
create trigger contact_logs_touch before update on public.contact_logs
  for each row execute function public.touch_updated_at();

drop trigger if exists app_settings_touch on public.app_settings;
create trigger app_settings_touch before update on public.app_settings
  for each row execute function public.touch_updated_at();

-- ---------- 6. TNR 건 번호 ----------
create or replace function public.next_case_no(p_year int)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_no int;
begin
  insert into public.case_counters as c (year, last_no)
  values (p_year, 1)
  on conflict (year) do update set last_no = c.last_no + 1
  returning c.last_no into v_no;

  return 'TNR-' || p_year::text || '-' || lpad(v_no::text, 3, '0');
end;
$$;

-- ---------- 7. TNR 건 생성 ----------
create or replace function public.create_tnr_case(p_payload jsonb)
returns public.tnr_cases
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := public.assert_active();
  v_case public.tnr_cases;
  v_year int := extract(year from (now() at time zone 'Asia/Seoul'))::int;
  v_planned timestamptz := coalesce(nullif(p_payload->>'planned_install_at', '')::timestamptz, now() + interval '1 day');
  v_assignee uuid := coalesce(nullif(p_payload->>'assignee_id', '')::uuid, v_uid);
  v_site text := btrim(coalesce(p_payload->>'site_name', ''));
begin
  if v_site = '' then
    raise exception '현장명을 입력하세요.';
  end if;

  insert into public.tnr_cases (
    case_no, site_name, address, reporter_name, reporter_phone, cat_desc, expected_count,
    assignee_id, planned_install_at, notes, source_log_id, created_by
  ) values (
    public.next_case_no(v_year),
    v_site,
    nullif(btrim(coalesce(p_payload->>'address', '')), ''),
    nullif(btrim(coalesce(p_payload->>'reporter_name', '')), ''),
    nullif(btrim(coalesce(p_payload->>'reporter_phone', '')), ''),
    nullif(btrim(coalesce(p_payload->>'cat_desc', '')), ''),
    nullif(p_payload->>'expected_count', '')::int,
    v_assignee,
    v_planned,
    nullif(btrim(coalesce(p_payload->>'notes', '')), ''),
    nullif(p_payload->>'source_log_id', '')::uuid,
    v_uid
  )
  returning * into v_case;

  insert into public.events (title, type, starts_at, status, auto, case_id, assignee_id, location, created_by)
  values ('포획틀 설치 · ' || v_case.site_name, '포획틀 설치', v_planned, '예정', true, v_case.id, v_assignee, v_case.address, v_uid);

  return v_case;
end;
$$;

-- ---------- 8. TNR 단계 전환 (핵심 트랜잭션) ----------
create or replace function public.tnr_advance(
  p_case_id uuid,
  p_action text,
  p_payload jsonb default '{}'::jsonb
)
returns public.tnr_cases
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := public.assert_active();
  v_case public.tnr_cases;
  v_trap public.traps;
  v_hosp public.hospitals;
  v_at timestamptz := now();
  v_next timestamptz;
  v_check_hours int := 4;
  v_withdraw_days int := 3;
  v_release_days int := 1;
  v_trap_id uuid;
  v_keep boolean;
  v_close_status text;
  v_reason text;
  v_prev_status text;
begin
  select * into v_case
    from public.tnr_cases
   where id = p_case_id and deleted_at is null
   for update;

  if not found then
    raise exception 'TNR 건을 찾을 수 없습니다.';
  end if;

  select coalesce(first_check_hours, 4), coalesce(withdraw_days, 3), coalesce(release_after_surgery_days, 1)
    into v_check_hours, v_withdraw_days, v_release_days
    from public.app_settings where id = 1;
  v_check_hours := coalesce(v_check_hours, 4);
  v_withdraw_days := coalesce(v_withdraw_days, 3);
  v_release_days := coalesce(v_release_days, 1);

  ---------------------------------------------------------------
  -- 1) 설치 완료 : 설치 예정 -> 포획 대기
  ---------------------------------------------------------------
  if p_action = 'install' then
    if v_case.status <> '설치 예정' then
      raise exception '설치 예정 상태에서만 설치 완료 처리할 수 있습니다. (현재: %)', v_case.status;
    end if;

    v_trap_id := nullif(p_payload->>'trap_id', '')::uuid;
    if v_trap_id is null then
      raise exception '설치할 포획틀을 선택하세요.';
    end if;

    v_at := coalesce(nullif(p_payload->>'installed_at', '')::timestamptz, now());
    v_next := coalesce(
      nullif(p_payload->>'next_check_at', '')::timestamptz,
      v_at + make_interval(hours => v_check_hours)
    );

    -- 중복 배정 차단 : '사용 가능' + 미연결 상태에서만 원자적 변경
    update public.traps
       set status = '설치됨',
           current_case_id = p_case_id,
           current_location = coalesce(nullif(p_payload->>'location', ''), v_case.address, v_case.site_name),
           last_changed_at = v_at
     where id = v_trap_id
       and deleted_at is null
       and status = '사용 가능'
       and current_case_id is null
    returning * into v_trap;

    if not found then
      if exists (select 1 from public.traps where id = v_trap_id and current_case_id is not null) then
        raise exception '이미 다른 TNR 건에 배정된 포획틀입니다.';
      end if;
      raise exception '사용 가능한 상태의 포획틀이 아닙니다.';
    end if;

    insert into public.trap_assignments (trap_id, case_id, started_at)
    values (v_trap.id, p_case_id, v_at);

    insert into public.trap_history (trap_id, from_status, to_status, case_id, location, actor_id, memo, created_at)
    values (v_trap.id, '사용 가능', '설치됨', p_case_id, v_trap.current_location, v_uid,
            'TNR 건 ' || v_case.case_no || ' 현장 설치', v_at);

    update public.tnr_cases
       set status = '포획 대기', trap_id = v_trap.id, installed_at = v_at
     where id = p_case_id
    returning * into v_case;

    update public.events
       set status = '완료', completed_at = v_at, completed_by = v_uid, completion_note = '포획틀 설치 완료'
     where case_id = p_case_id and auto and status = '예정' and type = '포획틀 설치';

    insert into public.events (title, type, starts_at, status, auto, case_id, trap_id, assignee_id, location, created_by)
    values
      ('점검·수거 · ' || v_case.site_name || ' (' || v_trap.code || ')', '점검·수거',
       v_next, '예정', true, p_case_id, v_trap.id, v_case.assignee_id, v_trap.current_location, v_uid),
      ('미포획 철수 기한 · ' || v_case.site_name || ' (' || v_trap.code || ')', '미포획 철수',
       v_at + make_interval(days => v_withdraw_days), '예정', true, p_case_id, v_trap.id, v_case.assignee_id, v_trap.current_location, v_uid);

  ---------------------------------------------------------------
  -- 2) 점검만 완료 (포획 없음)
  ---------------------------------------------------------------
  elsif p_action = 'check_only' then
    if v_case.status <> '포획 대기' or v_case.trap_id is null then
      raise exception '포획 대기 상태에서만 점검 완료를 기록할 수 있습니다.';
    end if;

    v_at := coalesce(nullif(p_payload->>'checked_at', '')::timestamptz, now());
    v_next := nullif(p_payload->>'next_check_at', '')::timestamptz;
    if v_next is null then
      raise exception '다음 점검 일시를 입력하세요.';
    end if;

    update public.traps
       set last_checked_at = v_at,
           last_changed_at = v_at,
           current_location = coalesce(nullif(p_payload->>'location', ''), current_location)
     where id = v_case.trap_id
    returning * into v_trap;

    insert into public.trap_history (trap_id, from_status, to_status, case_id, location, actor_id, memo, created_at)
    values (v_case.trap_id, v_trap.status, v_trap.status, p_case_id, v_trap.current_location, v_uid,
            coalesce(nullif(p_payload->>'memo', ''), '현장 점검 완료 (포획 없음)'), v_at);

    update public.events
       set status = '완료', completed_at = v_at, completed_by = v_uid, completion_note = '점검 완료 (포획 없음)'
     where id = (select id from public.events
                  where case_id = p_case_id and auto and status = '예정' and type = '점검·수거'
                  order by starts_at asc limit 1);

    update public.events set status = '취소'
     where case_id = p_case_id and auto and status = '예정' and type = '점검·수거';

    insert into public.events (title, type, starts_at, status, auto, case_id, trap_id, assignee_id, location, created_by)
    values ('점검·수거 · ' || v_case.site_name || ' (' || v_trap.code || ')', '점검·수거',
            v_next, '예정', true, p_case_id, v_trap.id,
            coalesce(nullif(p_payload->>'assignee_id', '')::uuid, v_case.assignee_id), v_trap.current_location, v_uid);

  ---------------------------------------------------------------
  -- 3) 포획 확인·수거 : 포획 대기 -> 이송 대기
  ---------------------------------------------------------------
  elsif p_action = 'caught' then
    if v_case.status <> '포획 대기' or v_case.trap_id is null then
      raise exception '포획 대기 상태에서만 포획 처리할 수 있습니다.';
    end if;

    v_at := coalesce(nullif(p_payload->>'caught_at', '')::timestamptz, now());
    v_next := coalesce(nullif(p_payload->>'deliver_at', '')::timestamptz, v_at + interval '3 hours');

    update public.traps
       set status = '회수·운반 중',
           current_location = coalesce(nullif(p_payload->>'location', ''), '회수·운반 중'),
           last_changed_at = v_at
     where id = v_case.trap_id
    returning * into v_trap;

    insert into public.trap_history (trap_id, from_status, to_status, case_id, location, actor_id, memo, created_at)
    values (v_trap.id, '설치됨', '회수·운반 중', p_case_id, v_trap.current_location, v_uid, '포획 확인·수거', v_at);

    update public.tnr_cases
       set status = '이송 대기',
           caught_at = v_at,
           cat_desc = coalesce(nullif(p_payload->>'cat_desc', ''), cat_desc)
     where id = p_case_id
    returning * into v_case;

    update public.events
       set status = '완료', completed_at = v_at, completed_by = v_uid, completion_note = '포획 확인'
     where id = (select id from public.events
                  where case_id = p_case_id and auto and status = '예정' and type = '점검·수거'
                  order by starts_at asc limit 1);

    update public.events set status = '취소'
     where case_id = p_case_id and auto and status = '예정' and type in ('점검·수거', '미포획 철수');

    insert into public.events (title, type, starts_at, status, auto, case_id, trap_id, assignee_id, location, created_by)
    values ('병원 이송 · ' || v_case.site_name || ' (' || v_trap.code || ')', '병원 이송',
            v_next, '예정', true, p_case_id, v_trap.id, v_case.assignee_id, null, v_uid);

  ---------------------------------------------------------------
  -- 4) 병원 이송 완료 : 이송 대기 -> 병원
  ---------------------------------------------------------------
  elsif p_action = 'deliver' then
    if v_case.status <> '이송 대기' then
      raise exception '이송 대기 상태에서만 병원 이송을 기록할 수 있습니다.';
    end if;
    if nullif(p_payload->>'hospital_id', '') is null then
      raise exception '이송한 병원을 선택하세요.';
    end if;

    select * into v_hosp
      from public.hospitals
     where id = (p_payload->>'hospital_id')::uuid and deleted_at is null;
    if not found then
      raise exception '병원 정보를 찾을 수 없습니다.';
    end if;

    v_at := coalesce(nullif(p_payload->>'delivered_at', '')::timestamptz, now());
    v_keep := coalesce((p_payload->>'keep_trap_at_hospital')::boolean, v_hosp.default_keep_trap);

    update public.tnr_cases
       set status = '병원',
           hospital_id = v_hosp.id,
           delivered_at = v_at,
           surgery_planned_at = nullif(p_payload->>'surgery_planned_at', '')::timestamptz,
           hospital_pickup_at = nullif(p_payload->>'hospital_pickup_at', '')::timestamptz,
           trap_left_at_hospital = v_keep
     where id = p_case_id
    returning * into v_case;

    if v_case.trap_id is not null then
      select * into v_trap from public.traps where id = v_case.trap_id for update;
      if found then
        v_prev_status := v_trap.status;
        if v_keep then
          update public.traps
             set status = '병원 보관', current_location = v_hosp.name, last_changed_at = v_at
           where id = v_trap.id
          returning * into v_trap;

          insert into public.trap_history (trap_id, from_status, to_status, case_id, location, actor_id, memo, created_at)
          values (v_trap.id, v_prev_status, '병원 보관', p_case_id, v_hosp.name, v_uid,
                  '병원 보관 (' || v_hosp.name || ')', v_at);
        else
          update public.traps
             set status = '세척 중', current_location = '센터', current_case_id = null, last_changed_at = v_at
           where id = v_trap.id
          returning * into v_trap;

          update public.trap_assignments
             set ended_at = v_at, end_reason = '센터 회수'
           where trap_id = v_trap.id and ended_at is null;

          insert into public.trap_history (trap_id, from_status, to_status, case_id, location, actor_id, memo, created_at)
          values (v_trap.id, v_prev_status, '세척 중', p_case_id, '센터', v_uid,
                  '병원 이송 후 센터 회수', v_at);

          insert into public.events (title, type, starts_at, status, auto, case_id, trap_id, assignee_id, location, created_by)
          values (v_trap.code || ' 세척·소독', '세척·소독', v_at, '예정', true, p_case_id, v_trap.id,
                  v_case.assignee_id, '센터', v_uid);
        end if;
      end if;
    end if;

    update public.events
       set status = '완료', completed_at = v_at, completed_by = v_uid, completion_note = '병원 이송 완료'
     where id = (select id from public.events
                  where case_id = p_case_id and auto and status = '예정' and type = '병원 이송'
                  order by starts_at asc limit 1);

    update public.events set status = '취소'
     where case_id = p_case_id and auto and status = '예정'
       and type in ('병원 이송', '점검·수거', '미포획 철수');

    if v_case.surgery_planned_at is not null then
      insert into public.events (title, type, starts_at, status, auto, case_id, trap_id, assignee_id, location, created_by)
      values ('수술 예정 · ' || v_hosp.name || ' · ' || v_case.site_name, '수술',
              v_case.surgery_planned_at, '예정', true, p_case_id, v_case.trap_id, v_case.assignee_id, v_hosp.name, v_uid);
    end if;

    if v_case.hospital_pickup_at is not null then
      insert into public.events (title, type, starts_at, status, auto, case_id, trap_id, assignee_id, location, created_by)
      values ('병원 인수 예정 · ' || v_hosp.name || ' · ' || v_case.site_name, '병원 인수',
              v_case.hospital_pickup_at, '예정', true, p_case_id, v_case.trap_id, v_case.assignee_id, v_hosp.name, v_uid);
    end if;

    if v_case.surgery_planned_at is null and v_case.hospital_pickup_at is null then
      insert into public.events (title, type, starts_at, status, auto, case_id, trap_id, assignee_id, location, created_by)
      values ('병원 일정 확인 · ' || v_hosp.name || ' · ' || v_case.site_name, '기타',
              public.kst_date_at(v_at, 1, time '10:00'), '예정', true, p_case_id, v_case.trap_id,
              v_case.assignee_id, v_hosp.name, v_uid);
    end if;

  ---------------------------------------------------------------
  -- 5) 수술 완료 : 병원 -> 방사 대기
  ---------------------------------------------------------------
  elsif p_action = 'surgery' then
    if v_case.status <> '병원' then
      raise exception '병원 상태에서만 수술 완료를 기록할 수 있습니다.';
    end if;

    v_at := coalesce(nullif(p_payload->>'surgery_at', '')::timestamptz, now());

    update public.tnr_cases
       set status = '방사 대기',
           surgery_at = v_at,
           cat_sex = coalesce(nullif(p_payload->>'cat_sex', ''), cat_sex),
           neutered = coalesce((p_payload->>'neutered')::boolean, true),
           ear_tipped = coalesce((p_payload->>'ear_tipped')::boolean, ear_tipped),
           surgery_note = coalesce(nullif(p_payload->>'surgery_note', ''), surgery_note),
           release_planned_at = coalesce(
             nullif(p_payload->>'release_planned_at', '')::timestamptz,
             v_at + make_interval(days => v_release_days)
           ),
           release_place = coalesce(nullif(p_payload->>'release_place', ''), release_place, address, site_name)
     where id = p_case_id
    returning * into v_case;

    update public.events
       set status = '완료', completed_at = v_at, completed_by = v_uid, completion_note = '수술 완료'
     where id = (select id from public.events
                  where case_id = p_case_id and auto and status = '예정' and type = '수술'
                  order by starts_at asc limit 1);

    update public.events set status = '취소'
     where case_id = p_case_id and auto and status = '예정'
       and (type = '수술' or (type = '기타' and title like '병원 일정 확인%'));

    insert into public.events (title, type, starts_at, status, auto, case_id, trap_id, assignee_id, location, created_by)
    values ('방사 · ' || v_case.site_name, '방사', v_case.release_planned_at, '예정', true,
            p_case_id, v_case.trap_id, v_case.assignee_id, v_case.release_place, v_uid);

  ---------------------------------------------------------------
  -- 6) 방사 완료 : 방사 대기 -> 방사 완료 (종결)
  ---------------------------------------------------------------
  elsif p_action = 'release' then
    if v_case.status <> '방사 대기' then
      raise exception '방사 대기 상태에서만 방사 완료 처리할 수 있습니다.';
    end if;

    v_at := coalesce(nullif(p_payload->>'released_at', '')::timestamptz, now());

    update public.tnr_cases
       set status = '방사 완료',
           released_at = v_at,
           closed_at = v_at,
           release_place = coalesce(nullif(p_payload->>'release_place', ''), release_place, address, site_name),
           notes = case
             when nullif(btrim(coalesce(p_payload->>'note', '')), '') is not null
             then concat_ws(E'\n', notes, '[방사] ' || btrim(p_payload->>'note'))
             else notes
           end
     where id = p_case_id
    returning * into v_case;

    update public.events
       set status = '완료', completed_at = v_at, completed_by = v_uid,
           completion_note = nullif(btrim(coalesce(p_payload->>'note', '')), '')
     where id = (select id from public.events
                  where case_id = p_case_id and auto and status = '예정' and type = '방사'
                  order by starts_at asc limit 1);

    update public.events set status = '취소'
     where case_id = p_case_id and auto and status = '예정'
       and type in ('방사', '병원 인수', '기타');

    -- 포획틀이 병원에 남아 있으면 회수 일정 자동 생성
    if coalesce(v_case.trap_left_at_hospital, false) and v_case.trap_id is not null then
      select * into v_trap from public.traps where id = v_case.trap_id for update;
      if found and v_trap.status = '병원 보관' then
        select * into v_hosp from public.hospitals where id = v_case.hospital_id;
        insert into public.events (title, type, starts_at, status, auto, case_id, trap_id, assignee_id, location, notes, created_by)
        values ('포획틀 회수 · ' || v_trap.code || ' (' || coalesce(v_hosp.name, '병원') || ')', '포획틀 회수',
                public.kst_date_at(v_at, 1, time '10:00'), '예정', true, p_case_id, v_trap.id,
                v_case.assignee_id, coalesce(v_hosp.name, ''),
                '방사 완료 후 병원에 보관 중인 포획틀 회수', v_uid);
      end if;
    end if;

  ---------------------------------------------------------------
  -- 7) 종결 : 미포획 철수 / 취소
  ---------------------------------------------------------------
  elsif p_action in ('withdraw', 'close') then
    if p_action = 'withdraw' then
      if v_case.status not in ('설치 예정', '포획 대기') then
        raise exception '미포획 철수는 설치 예정 또는 포획 대기 상태에서만 가능합니다. (현재: %)', v_case.status;
      end if;
      v_close_status := '미포획 종결';
      v_reason := coalesce(nullif(btrim(coalesce(p_payload->>'note', '')), ''), '미포획 철수');
    else
      if v_case.closed_at is not null then
        raise exception '이미 종결된 TNR 건입니다.';
      end if;
      v_close_status := coalesce(nullif(p_payload->>'status', ''), '취소');
      if v_close_status not in ('취소', '미포획 종결') then
        raise exception '잘못된 종결 상태입니다.';
      end if;
      if v_close_status = '미포획 종결' and v_case.status not in ('설치 예정', '포획 대기') then
        raise exception '미포획 종결은 설치 예정 또는 포획 대기 상태에서만 가능합니다.';
      end if;
      v_reason := nullif(btrim(coalesce(p_payload->>'reason', '')), '');
      if v_reason is null then
        raise exception '종결 사유를 입력하세요.';
      end if;
    end if;

    v_at := coalesce(nullif(p_payload->>'at', '')::timestamptz, now());

    -- 현장에 있는 포획틀은 회수·세척 대상으로 전환
    if v_case.trap_id is not null then
      select * into v_trap from public.traps where id = v_case.trap_id for update;
      if found and v_trap.current_case_id = p_case_id then
        v_prev_status := v_trap.status;

        if v_trap.status = '병원 보관' then
          select * into v_hosp from public.hospitals where id = v_case.hospital_id;
          insert into public.events (title, type, starts_at, status, auto, case_id, trap_id, assignee_id, location, notes, created_by)
          values ('포획틀 회수 · ' || v_trap.code || ' (' || coalesce(v_hosp.name, '병원') || ')', '포획틀 회수',
                  public.kst_date_at(v_at, 1, time '10:00'), '예정', true, p_case_id, v_trap.id,
                  v_case.assignee_id, coalesce(v_hosp.name, ''),
                  '종결 후 병원 보관 포획틀 회수', v_uid);
        else
          update public.traps
             set status = '세척 중', current_location = '센터', current_case_id = null, last_changed_at = v_at
           where id = v_trap.id
          returning * into v_trap;

          update public.trap_assignments
             set ended_at = v_at, end_reason = v_close_status
           where trap_id = v_trap.id and ended_at is null;

          insert into public.trap_history (trap_id, from_status, to_status, case_id, location, actor_id, memo, created_at)
          values (v_trap.id, v_prev_status, '세척 중', p_case_id, '센터', v_uid,
                  v_close_status || ': ' || v_reason, v_at);

          insert into public.events (title, type, starts_at, status, auto, case_id, trap_id, assignee_id, location, created_by)
          values (v_trap.code || ' 세척·소독', '세척·소독', v_at, '예정', true, p_case_id, v_trap.id,
                  v_case.assignee_id, '센터', v_uid);

          update public.tnr_cases
             set trap_recovered_at = coalesce(trap_recovered_at, v_at)
           where id = p_case_id;
        end if;
      end if;
    end if;

    update public.tnr_cases
       set status = v_close_status,
           closed_at = v_at,
           close_reason = v_reason
     where id = p_case_id
    returning * into v_case;

    if p_action = 'withdraw' then
      update public.events
         set status = '완료', completed_at = v_at, completed_by = v_uid, completion_note = v_reason
       where id = (select id from public.events
                    where case_id = p_case_id and auto and status = '예정' and type = '미포획 철수'
                    order by starts_at asc limit 1);
    end if;

    update public.events set status = '취소'
     where case_id = p_case_id and auto and status = '예정'
       and type in ('포획틀 설치', '점검·수거', '미포획 철수', '병원 이송', '수술', '방사', '병원 인수', '기타');

  else
    raise exception '알 수 없는 작업입니다: %', p_action;
  end if;

  return v_case;
end;
$$;

-- ---------- 9. 포획틀 회수 / 세척 ----------
create or replace function public.trap_recover(p_trap_id uuid, p_memo text default null)
returns public.traps
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := public.assert_active();
  v_trap public.traps;
  v_case_id uuid;
  v_assignee uuid;
  v_at timestamptz := now();
  v_prev_status text;
begin
  select * into v_trap from public.traps where id = p_trap_id and deleted_at is null for update;
  if not found then
    raise exception '포획틀을 찾을 수 없습니다.';
  end if;
  if v_trap.status not in ('병원 보관', '설치됨', '회수·운반 중') then
    raise exception '회수할 수 있는 상태가 아닙니다. (현재: %)', v_trap.status;
  end if;

  v_prev_status := v_trap.status;
  v_case_id := v_trap.current_case_id;

  update public.traps
     set status = '세척 중', current_location = '센터', current_case_id = null, last_changed_at = v_at
   where id = v_trap.id
  returning * into v_trap;

  update public.trap_assignments
     set ended_at = v_at, end_reason = '회수'
   where trap_id = v_trap.id and ended_at is null;

  insert into public.trap_history (trap_id, from_status, to_status, case_id, location, actor_id, memo, created_at)
  values (v_trap.id, v_prev_status, '세척 중', v_case_id, '센터', v_uid,
          coalesce(nullif(p_memo, ''), '포획틀 회수'), v_at);

  if v_case_id is not null then
    update public.tnr_cases
       set trap_recovered_at = coalesce(trap_recovered_at, v_at)
     where id = v_case_id;

    select assignee_id into v_assignee from public.tnr_cases where id = v_case_id;

    update public.events
       set status = '완료', completed_at = v_at, completed_by = v_uid, completion_note = '포획틀 회수 완료'
     where id = (select id from public.events
                  where case_id = v_case_id and auto and status = '예정' and type = '포획틀 회수'
                    and (trap_id = v_trap.id or trap_id is null)
                  order by starts_at asc limit 1);

    update public.events set status = '취소'
     where case_id = v_case_id and auto and status = '예정'
       and type in ('포획틀 회수', '병원 인수')
       and (trap_id = v_trap.id or trap_id is null);
  end if;

  if not exists (
    select 1 from public.events
     where trap_id = v_trap.id and status = '예정' and type = '세척·소독'
  ) then
    insert into public.events (title, type, starts_at, status, auto, case_id, trap_id, assignee_id, location, created_by)
    values (v_trap.code || ' 세척·소독', '세척·소독', v_at, '예정', true, v_case_id,
            v_trap.id, coalesce(v_assignee, v_uid), '센터', v_uid);
  end if;

  return v_trap;
end;
$$;

create or replace function public.trap_finish_cleaning(p_trap_id uuid, p_memo text default null)
returns public.traps
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := public.assert_active();
  v_trap public.traps;
  v_at timestamptz := now();
  v_prev_status text;
begin
  select * into v_trap from public.traps where id = p_trap_id and deleted_at is null for update;
  if not found then
    raise exception '포획틀을 찾을 수 없습니다.';
  end if;
  if v_trap.status not in ('세척 중', '수리 필요') then
    raise exception '세척 중이거나 수리 필요 상태에서만 완료 처리할 수 있습니다. (현재: %)', v_trap.status;
  end if;

  v_prev_status := v_trap.status;

  update public.traps
     set status = '사용 가능',
         current_case_id = null,
         current_location = '창고',
         last_cleaned_at = v_at,
         last_changed_at = v_at
   where id = v_trap.id
  returning * into v_trap;

  update public.trap_assignments
     set ended_at = v_at, end_reason = '세척 완료'
   where trap_id = v_trap.id and ended_at is null;

  insert into public.trap_history (trap_id, from_status, to_status, case_id, location, actor_id, memo, created_at)
  values (v_trap.id, v_prev_status, '사용 가능', null, '창고', v_uid,
          coalesce(nullif(p_memo, ''), case when v_prev_status = '수리 필요' then '수리 완료' else '세척·소독 완료' end), v_at);

  update public.events
     set status = '완료', completed_at = v_at, completed_by = v_uid, completion_note = '세척·소독 완료'
   where trap_id = v_trap.id and auto and status = '예정' and type = '세척·소독';

  return v_trap;
end;
$$;

-- ---------- 10. 포획틀 등록 / 관리자 상태 변경 ----------
create or replace function public.create_trap(p_payload jsonb)
returns public.traps
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := public.assert_active();
  v_trap public.traps;
  v_code text := btrim(coalesce(p_payload->>'code', ''));
begin
  if not public.is_admin() then
    raise exception '관리자만 포획틀을 등록할 수 있습니다.';
  end if;
  if v_code = '' then
    raise exception '관리번호를 입력하세요.';
  end if;

  insert into public.traps (code, alias, spec, purchased_on, memo, current_location)
  values (
    v_code,
    nullif(btrim(coalesce(p_payload->>'alias', '')), ''),
    nullif(btrim(coalesce(p_payload->>'spec', '')), ''),
    nullif(p_payload->>'purchased_on', '')::date,
    nullif(btrim(coalesce(p_payload->>'memo', '')), ''),
    coalesce(nullif(btrim(coalesce(p_payload->>'location', '')), ''), '창고')
  )
  returning * into v_trap;

  insert into public.trap_history (trap_id, from_status, to_status, location, actor_id, memo)
  values (v_trap.id, null, '사용 가능', v_trap.current_location, v_uid, '신규 등록');

  return v_trap;
exception
  when unique_violation then
    raise exception '이미 같은 관리번호의 포획틀이 있습니다.';
end;
$$;

create or replace function public.trap_change_status(p_trap_id uuid, p_to text, p_memo text default null)
returns public.traps
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := public.assert_active();
  v_trap public.traps;
  v_at timestamptz := now();
  v_prev_status text;
begin
  if not public.is_admin() then
    raise exception '관리자만 포획틀 상태를 변경할 수 있습니다.';
  end if;

  select * into v_trap from public.traps where id = p_trap_id and deleted_at is null for update;
  if not found then
    raise exception '포획틀을 찾을 수 없습니다.';
  end if;

  v_prev_status := v_trap.status;
  if v_prev_status = p_to then
    raise exception '이미 같은 상태입니다.';
  end if;

  if p_to = '수리 필요' then
    if v_prev_status not in ('사용 가능', '세척 중') or v_trap.current_case_id is not null then
      raise exception '사용 가능 또는 세척 중인 포획틀만 수리 필요로 변경할 수 있습니다.';
    end if;
    update public.traps
       set status = '수리 필요', current_location = '센터', last_changed_at = v_at
     where id = v_trap.id
    returning * into v_trap;

  elsif p_to in ('분실', '폐기') then
    if v_prev_status in ('분실', '폐기') then
      raise exception '이미 종결된 포획틀입니다.';
    end if;

    update public.trap_assignments
       set ended_at = v_at, end_reason = p_to
     where trap_id = v_trap.id and ended_at is null;

    update public.events set status = '취소'
     where trap_id = v_trap.id and auto and status = '예정'
       and type in ('점검·수거', '미포획 철수', '포획틀 회수', '세척·소독', '병원 인수');

    update public.traps
       set status = p_to,
           current_case_id = null,
           current_location = case when p_to = '분실' then '소재 불명' else '폐기' end,
           last_changed_at = v_at
     where id = v_trap.id
    returning * into v_trap;

  elsif p_to = '사용 가능' then
    if v_prev_status not in ('분실', '폐기') then
      raise exception '분실 또는 폐기 상태에서만 재고로 복귀할 수 있습니다.';
    end if;
    update public.traps
       set status = '사용 가능', current_location = '창고', last_changed_at = v_at
     where id = v_trap.id
    returning * into v_trap;

  else
    raise exception '허용되지 않는 상태 변경입니다: %', p_to;
  end if;

  insert into public.trap_history (trap_id, from_status, to_status, case_id, location, actor_id, memo, created_at)
  values (v_trap.id, v_prev_status, p_to, null, v_trap.current_location, v_uid, nullif(p_memo, ''), v_at);

  return v_trap;
end;
$$;

-- ---------- 11. 권한 부여 ----------
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    grant usage on schema public to anon, authenticated, service_role;
    grant all on all tables in schema public to anon, authenticated, service_role;
    grant all on all sequences in schema public to anon, authenticated, service_role;
    grant execute on all functions in schema public to anon, authenticated, service_role;
    revoke all on public.case_counters from anon, authenticated;
  end if;
end $$;
