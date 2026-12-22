-- ============================================================
--  TNR 통합관리 웹앱 · 기본 데이터 (선택)
--  schema.sql 실행 후 한 번만 실행하세요.
--  병원 이름·연락처·포획틀 관리번호는 실제 값으로 바꿔 사용하세요.
-- ============================================================

insert into public.app_settings (id, org_name, first_check_hours, withdraw_days, release_after_surgery_days)
values (1, '강화군 길고양이 보호소', 4, 3, 1)
on conflict (id) do nothing;

insert into public.hospitals (name, phone, default_keep_trap, memo)
select v.name, v.phone, v.keep, v.memo
from (values
  ('강화동물병원', '032-000-0001', true, 'TNR 수술 협력 병원 (예시)'),
  ('길상동물의료센터', '032-000-0002', false, '당일 회수 원칙 (예시)')
) as v(name, phone, keep, memo)
where not exists (select 1 from public.hospitals h where h.name = v.name and h.deleted_at is null);

insert into public.traps (code, alias, spec, current_location, memo)
select v.code, v.alias, v.spec, '창고', v.memo
from (values
  ('T-01', '기본형 1호', '접이식 대형', null),
  ('T-02', '기본형 2호', '접이식 대형', null),
  ('T-03', '기본형 3호', '접이식 대형', null),
  ('T-04', '소형 1호', '고정식 소형', null),
  ('T-05', '소형 2호', '고정식 소형', null),
  ('T-06', '예비 1호', '접이식 대형', '미끼통 포함')
) as v(code, alias, spec, memo)
where not exists (select 1 from public.traps t where lower(t.code) = lower(v.code) and t.deleted_at is null);
