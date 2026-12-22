import type { CaseStatus, EventType, LogStatus, TrapStatus } from './types'

export const APP_NAME = 'TNR 일지'
export const APP_FULL_NAME = 'TNR 통합관리'

/** TNR 목록 탭 */
export const CASE_TABS = [
  { key: '전체', label: '전체', statuses: null as CaseStatus[] | null },
  { key: '설치 예정', label: '설치 예정', statuses: ['설치 예정'] as CaseStatus[] },
  { key: '포획 대기', label: '포획 대기', statuses: ['포획 대기'] as CaseStatus[] },
  { key: '이송 대기', label: '이송 대기', statuses: ['이송 대기'] as CaseStatus[] },
  { key: '병원', label: '병원', statuses: ['병원'] as CaseStatus[] },
  { key: '방사 대기', label: '방사 대기', statuses: ['방사 대기'] as CaseStatus[] },
  { key: '종결', label: '종결', statuses: ['방사 완료', '미포획 종결', '취소'] as CaseStatus[] },
]

export const OPEN_CASE_STATUSES: CaseStatus[] = [
  '설치 예정',
  '포획 대기',
  '이송 대기',
  '병원',
  '방사 대기',
]

export function isOpenCase(status: CaseStatus | string): boolean {
  return (OPEN_CASE_STATUSES as string[]).includes(status)
}

/** TNR 5단계 (진행 표시용) */
export const CASE_STEPS = [
  { key: 'install', label: '설치', status: '포획 대기' },
  { key: 'caught', label: '포획', status: '이송 대기' },
  { key: 'deliver', label: '이송', status: '병원' },
  { key: 'surgery', label: '수술', status: '방사 대기' },
  { key: 'release', label: '방사', status: '방사 완료' },
] as const

export function caseStepIndex(status: CaseStatus): number {
  switch (status) {
    case '설치 예정':
      return 0
    case '포획 대기':
      return 1
    case '이송 대기':
      return 2
    case '병원':
      return 3
    case '방사 대기':
      return 4
    case '방사 완료':
      return 5
    default:
      return -1
  }
}

export const CASE_STATUS_STYLE: Record<CaseStatus, string> = {
  '설치 예정': 'bg-slate-100 text-slate-700 ring-slate-300',
  '포획 대기': 'bg-blue-50 text-blue-700 ring-blue-200',
  '이송 대기': 'bg-amber-50 text-amber-800 ring-amber-300',
  '병원': 'bg-violet-50 text-violet-700 ring-violet-200',
  '방사 대기': 'bg-pink-50 text-pink-700 ring-pink-200',
  '방사 완료': 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  '미포획 종결': 'bg-stone-100 text-stone-600 ring-stone-300',
  '취소': 'bg-rose-50 text-rose-700 ring-rose-200',
}

export const CASE_STATUS_DESC: Record<CaseStatus, string> = {
  '설치 예정': '포획틀 설치 일정이 잡혀 있습니다.',
  '포획 대기': '현장에 포획틀이 설치되어 있습니다.',
  '이송 대기': '고양이를 포획했습니다. 병원으로 이송하세요.',
  '병원': '병원에 인계했습니다. 수술 결과를 기록하세요.',
  '방사 대기': '수술을 마쳤습니다. 방사 일정을 확인하세요.',
  '방사 완료': '모든 과정이 끝났습니다.',
  '미포획 종결': '포획 없이 철수해 종결했습니다.',
  '취소': '취소 사유와 함께 종결했습니다.',
}

export const TRAP_STATUS_STYLE: Record<TrapStatus, string> = {
  '사용 가능': 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  '설치됨': 'bg-blue-50 text-blue-700 ring-blue-200',
  '회수·운반 중': 'bg-amber-50 text-amber-800 ring-amber-300',
  '병원 보관': 'bg-violet-50 text-violet-700 ring-violet-200',
  '세척 중': 'bg-cyan-50 text-cyan-700 ring-cyan-200',
  '수리 필요': 'bg-orange-50 text-orange-700 ring-orange-200',
  '분실': 'bg-rose-50 text-rose-700 ring-rose-200',
  '폐기': 'bg-slate-100 text-slate-500 ring-slate-300',
}

export const TRAP_STATUS_DOT: Record<TrapStatus, string> = {
  '사용 가능': 'bg-emerald-500',
  '설치됨': 'bg-blue-500',
  '회수·운반 중': 'bg-amber-500',
  '병원 보관': 'bg-violet-500',
  '세척 중': 'bg-cyan-500',
  '수리 필요': 'bg-orange-500',
  '분실': 'bg-rose-500',
  '폐기': 'bg-slate-400',
}

export const LOG_STATUS_STYLE: Record<LogStatus, string> = {
  '미처리': 'bg-rose-50 text-rose-700 ring-rose-200',
  '처리중': 'bg-amber-50 text-amber-800 ring-amber-300',
  '완료': 'bg-emerald-50 text-emerald-700 ring-emerald-200',
}

export const CHANNEL_ICON: Record<string, string> = {
  '전화': 'phone',
  '문자': 'message',
  '카카오톡': 'message',
  '방문': 'user',
  '기타': 'edit',
}

export const EVENT_TYPE_STYLE: Record<
  EventType,
  { icon: string; dot: string; chip: string; soft: string; text: string; border: string }
> = {
  '포획틀 설치': {
    icon: '🪤',
    dot: 'bg-blue-500',
    chip: 'bg-blue-100 text-blue-800',
    soft: 'bg-blue-50 text-blue-700',
    text: 'text-blue-700',
    border: 'border-blue-400',
  },
  '점검·수거': {
    icon: '🔎',
    dot: 'bg-orange-500',
    chip: 'bg-orange-100 text-orange-800',
    soft: 'bg-orange-50 text-orange-700',
    text: 'text-orange-700',
    border: 'border-orange-400',
  },
  '미포획 철수': {
    icon: '↩️',
    dot: 'bg-stone-500',
    chip: 'bg-stone-200 text-stone-700',
    soft: 'bg-stone-100 text-stone-700',
    text: 'text-stone-600',
    border: 'border-stone-400',
  },
  '병원 이송': {
    icon: '🚗',
    dot: 'bg-violet-500',
    chip: 'bg-violet-100 text-violet-800',
    soft: 'bg-violet-50 text-violet-700',
    text: 'text-violet-700',
    border: 'border-violet-400',
  },
  '수술': {
    icon: '🏥',
    dot: 'bg-pink-500',
    chip: 'bg-pink-100 text-pink-800',
    soft: 'bg-pink-50 text-pink-700',
    text: 'text-pink-700',
    border: 'border-pink-400',
  },
  '병원 인수': {
    icon: '📋',
    dot: 'bg-indigo-500',
    chip: 'bg-indigo-100 text-indigo-800',
    soft: 'bg-indigo-50 text-indigo-700',
    text: 'text-indigo-700',
    border: 'border-indigo-400',
  },
  '방사': {
    icon: '🐈',
    dot: 'bg-emerald-500',
    chip: 'bg-emerald-100 text-emerald-800',
    soft: 'bg-emerald-50 text-emerald-700',
    text: 'text-emerald-700',
    border: 'border-emerald-500',
  },
  '포획틀 회수': {
    icon: '📦',
    dot: 'bg-stone-400',
    chip: 'bg-stone-100 text-stone-700',
    soft: 'bg-stone-50 text-stone-600',
    text: 'text-stone-600',
    border: 'border-stone-300',
  },
  '세척·소독': {
    icon: '🧽',
    dot: 'bg-slate-400',
    chip: 'bg-slate-100 text-slate-700',
    soft: 'bg-slate-50 text-slate-600',
    text: 'text-slate-600',
    border: 'border-slate-300',
  },
  '후속 연락': {
    icon: '📞',
    dot: 'bg-yellow-400',
    chip: 'bg-yellow-100 text-yellow-800',
    soft: 'bg-yellow-50 text-yellow-800',
    text: 'text-yellow-700',
    border: 'border-yellow-400',
  },
  '기타': {
    icon: '📌',
    dot: 'bg-sky-400',
    chip: 'bg-sky-100 text-sky-800',
    soft: 'bg-sky-50 text-sky-700',
    text: 'text-sky-700',
    border: 'border-sky-400',
  },
}

/** 자동 생성 일정 중 'TNR 건에서 처리'해야 하는 유형 */
export const WORKFLOW_EVENT_TYPES: EventType[] = [
  '포획틀 설치',
  '점검·수거',
  '미포획 철수',
  '병원 이송',
  '수술',
  '병원 인수',
  '방사',
  '포획틀 회수',
]

export const DEFAULT_SETTINGS = {
  id: 1,
  org_name: '동물보호소',
  first_check_hours: 4,
  withdraw_days: 3,
  release_after_surgery_days: 1,
  morning_summary_time: '08:00',
  updated_at: '',
}
