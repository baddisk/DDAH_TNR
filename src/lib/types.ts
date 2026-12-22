export type Role = 'admin' | 'staff'

export type Profile = {
  id: string
  name: string
  email: string | null
  role: Role
  active: boolean
  created_at: string
}

export type Hospital = {
  id: string
  name: string
  phone: string | null
  default_keep_trap: boolean
  memo: string | null
  created_at: string
  deleted_at: string | null
}

export const TRAP_STATUSES = [
  '사용 가능',
  '설치됨',
  '회수·운반 중',
  '병원 보관',
  '세척 중',
  '수리 필요',
  '분실',
  '폐기',
] as const
export type TrapStatus = (typeof TRAP_STATUSES)[number]

export type Trap = {
  id: string
  code: string
  alias: string | null
  spec: string | null
  purchased_on: string | null
  status: TrapStatus
  current_case_id: string | null
  current_location: string | null
  last_cleaned_at: string | null
  last_checked_at: string | null
  last_changed_at: string
  memo: string | null
  created_at: string
  deleted_at: string | null
}

export const CASE_STATUSES = [
  '설치 예정',
  '포획 대기',
  '이송 대기',
  '병원',
  '방사 대기',
  '방사 완료',
  '미포획 종결',
  '취소',
] as const
export type CaseStatus = (typeof CASE_STATUSES)[number]

export type TnrCase = {
  id: string
  case_no: string
  site_name: string
  address: string | null
  reporter_name: string | null
  reporter_phone: string | null
  cat_desc: string | null
  expected_count: number | null
  status: CaseStatus
  assignee_id: string | null
  source_log_id: string | null
  trap_id: string | null
  hospital_id: string | null
  planned_install_at: string | null
  installed_at: string | null
  caught_at: string | null
  delivered_at: string | null
  surgery_planned_at: string | null
  surgery_at: string | null
  hospital_pickup_at: string | null
  release_planned_at: string | null
  released_at: string | null
  release_place: string | null
  trap_left_at_hospital: boolean | null
  cat_sex: '수컷' | '암컷' | '미상' | null
  neutered: boolean | null
  ear_tipped: boolean | null
  surgery_note: string | null
  close_reason: string | null
  trap_recovered_at: string | null
  notes: string | null
  created_by: string | null
  created_at: string
  closed_at: string | null
  deleted_at: string | null
}

export type CaseLite = Pick<
  TnrCase,
  | 'id'
  | 'case_no'
  | 'site_name'
  | 'status'
  | 'assignee_id'
  | 'trap_id'
  | 'hospital_id'
  | 'closed_at'
  | 'planned_install_at'
  | 'installed_at'
  | 'address'
>

export const CHANNELS = ['전화', '문자', '카카오톡', '방문', '기타'] as const
export type Channel = (typeof CHANNELS)[number]

export const DIRECTIONS = ['수신', '발신'] as const
export type Direction = (typeof DIRECTIONS)[number]

export const CATEGORIES = [
  'TNR',
  '유기동물 신고',
  '입양·분양',
  '병원',
  '민원',
  '봉사·후원',
  '기타',
] as const
export type Category = (typeof CATEGORIES)[number]

export const LOG_STATUSES = ['미처리', '처리중', '완료'] as const
export type LogStatus = (typeof LOG_STATUSES)[number]

export type ContactLog = {
  id: string
  occurred_at: string
  channel: Channel
  direction: Direction
  contact_name: string | null
  contact_phone: string | null
  phone_digits: string | null
  category: Category
  content: string
  status: LogStatus
  assignee_id: string | null
  case_id: string | null
  follow_up_at: string | null
  follow_up_done: boolean
  created_by: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
}

export const EVENT_TYPES = [
  '포획틀 설치',
  '점검·수거',
  '미포획 철수',
  '병원 이송',
  '수술',
  '병원 인수',
  '방사',
  '포획틀 회수',
  '세척·소독',
  '후속 연락',
  '기타',
] as const
export type EventType = (typeof EVENT_TYPES)[number]

export const EVENT_STATUSES = ['예정', '완료', '취소'] as const
export type EventStatus = (typeof EVENT_STATUSES)[number]

export type AppEvent = {
  id: string
  title: string
  type: EventType
  starts_at: string
  ends_at: string | null
  all_day: boolean
  status: EventStatus
  auto: boolean
  case_id: string | null
  log_id: string | null
  trap_id: string | null
  assignee_id: string | null
  location: string | null
  notes: string | null
  completed_at: string | null
  completed_by: string | null
  completion_note: string | null
  created_by: string | null
  created_at: string
}

export type EventView = AppEvent & {
  case?: CaseLite | null
  assignee?: { id: string; name: string } | null
  trap?: { id: string; code: string; alias: string | null } | null
}

export type DailyNote = {
  id: string
  note_date: string
  content: string
  updated_by: string | null
  updated_at: string
}

export type AppSettings = {
  id: number
  org_name: string
  first_check_hours: number
  withdraw_days: number
  release_after_surgery_days: number
  morning_summary_time: string
  updated_at: string
}

export type TrapHistory = {
  id: string
  trap_id: string
  from_status: TrapStatus | null
  to_status: TrapStatus
  case_id: string | null
  location: string | null
  actor_id: string | null
  memo: string | null
  created_at: string
}

export type AuditLog = {
  id: number
  actor_id: string | null
  table_name: string
  record_id: string | null
  action: string
  summary: string | null
  created_at: string
}

export type ActionResult = { ok: true } | { ok: false; error: string }
export type ActionResultWithId = { ok: true; id: string } | { ok: false; error: string }

export type CaseActionName =
  | 'install'
  | 'check_only'
  | 'caught'
  | 'deliver'
  | 'surgery'
  | 'release'
  | 'withdraw'
  | 'close'
