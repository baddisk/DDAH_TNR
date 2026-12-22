import { cache } from 'react'
import { createClient } from './supabase/server'
import { DEFAULT_SETTINGS } from './constants'
import type {
  AppEvent,
  AppSettings,
  CaseLite,
  EventView,
  Hospital,
  Profile,
  Trap,
  TnrCase,
} from './types'

export type Lookups = {
  profiles: Profile[]
  cases: CaseLite[]
  traps: Pick<Trap, 'id' | 'code' | 'alias'>[]
}

export async function fetchProfiles(): Promise<Profile[]> {
  const supabase = await createClient()
  const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: true })
  return (data ?? []) as Profile[]
}

export async function fetchHospitals(): Promise<Hospital[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('hospitals')
    .select('*')
    .is('deleted_at', null)
    .order('name', { ascending: true })
  return (data ?? []) as Hospital[]
}

export async function fetchAllHospitals(): Promise<Hospital[]> {
  const supabase = await createClient()
  const { data } = await supabase.from('hospitals').select('*').order('name', { ascending: true })
  return (data ?? []) as Hospital[]
}

export async function fetchTraps(): Promise<Trap[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('traps')
    .select('*')
    .is('deleted_at', null)
    .order('code', { ascending: true })
  return (data ?? []) as Trap[]
}

/** 요청 단위 캐시: 레이아웃과 페이지가 같은 설정을 두 번 조회하지 않습니다. */
export const fetchSettings = cache(async (): Promise<AppSettings> => {
  const supabase = await createClient()
  const { data } = await supabase.from('app_settings').select('*').eq('id', 1).maybeSingle()
  return { ...DEFAULT_SETTINGS, ...((data as Partial<AppSettings> | null) ?? {}) } as AppSettings
})

/** 모든 미삭제 TNR 건의 가벼운 목록 (조인·표시용) */
export async function fetchCaseLites(): Promise<CaseLite[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('tnr_cases')
    .select('id, case_no, site_name, status, assignee_id, trap_id, hospital_id, closed_at, planned_install_at, installed_at, address')
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
  return (data ?? []) as CaseLite[]
}

/** 진행 중(미종결) TNR 건 전체 */
export async function fetchOpenCases(): Promise<TnrCase[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('tnr_cases')
    .select('*')
    .is('deleted_at', null)
    .is('closed_at', null)
    .order('created_at', { ascending: false })
  return (data ?? []) as TnrCase[]
}

export async function fetchLookups(): Promise<Lookups> {
  const supabase = await createClient()
  const [profilesRes, casesRes, trapsRes] = await Promise.all([
    supabase.from('profiles').select('*').order('created_at', { ascending: true }),
    supabase
      .from('tnr_cases')
      .select('id, case_no, site_name, status, assignee_id, trap_id, hospital_id, closed_at, planned_install_at, installed_at, address')
      .is('deleted_at', null)
      .order('created_at', { ascending: false }),
    supabase.from('traps').select('id, code, alias').is('deleted_at', null).order('code', { ascending: true }),
  ])
  return {
    profiles: (profilesRes.data ?? []) as Profile[],
    cases: (casesRes.data ?? []) as CaseLite[],
    traps: (trapsRes.data ?? []) as Pick<Trap, 'id' | 'code' | 'alias'>[],
  }
}

export function enrichEvents(events: AppEvent[], lookups: Lookups): EventView[] {
  const profileMap = new Map(lookups.profiles.map((p) => [p.id, p]))
  const caseMap = new Map(lookups.cases.map((c) => [c.id, c]))
  const trapMap = new Map(lookups.traps.map((t) => [t.id, t]))
  return events.map((e) => {
    const p = e.assignee_id ? profileMap.get(e.assignee_id) : undefined
    return {
      ...e,
      case: e.case_id ? caseMap.get(e.case_id) ?? null : null,
      assignee: p ? { id: p.id, name: p.name } : null,
      trap: e.trap_id ? trapMap.get(e.trap_id) ?? null : null,
    }
  })
}

/** 기간 내 일정 (취소 제외) */
export async function fetchEventsInRange(fromIso: string, toIso: string): Promise<AppEvent[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('events')
    .select('*')
    .gte('starts_at', fromIso)
    .lt('starts_at', toIso)
    .neq('status', '취소')
    .order('starts_at', { ascending: true })
    .limit(1000)
  return (data ?? []) as AppEvent[]
}

/** 기한 지난 예정 일정 */
export async function fetchOverdueEvents(nowIso: string, limit = 50): Promise<AppEvent[]> {
  const supabase = await createClient()
  const { data } = await supabase
    .from('events')
    .select('*')
    .eq('status', '예정')
    .lt('starts_at', nowIso)
    .order('starts_at', { ascending: true })
    .limit(limit)
  return (data ?? []) as AppEvent[]
}

export function profileName(profiles: Profile[], id: string | null | undefined): string {
  if (!id) return ''
  return profiles.find((p) => p.id === id)?.name ?? ''
}
