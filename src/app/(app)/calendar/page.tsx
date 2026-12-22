import { headers } from 'next/headers'
import {
  enrichEvents,
  fetchCaseLites,
  fetchEventsInRange,
  fetchOverdueEvents,
  fetchProfiles,
} from '@/lib/queries'
import { createClient } from '@/lib/supabase/server'
import {
  addDaysKey,
  isValidDateKey,
  isValidMonthKey,
  kstDayRange,
  monthGridStart,
  todayKeyKst,
  weekdayIndexFromKey,
} from '@/lib/format'
import { EVENT_TYPES, type AppEvent } from '@/lib/types'
import { CalendarView, type CalendarFilters } from '@/components/CalendarView'

export const metadata = { title: '일정' }

type SP = Record<string, string | string[] | undefined>

function pick(v: string | string[] | undefined): string {
  return typeof v === 'string' ? v : ''
}

const VIEWS = ['today', 'list', 'week', 'month'] as const
type View = (typeof VIEWS)[number]

export default async function CalendarPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams
  const h = await headers()
  const ua = h.get('user-agent') ?? ''
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua)

  const todayKey = todayKeyKst()
  const nowIso = new Date().toISOString()
  const dateParam = pick(sp.date)
  const date = isValidDateKey(dateParam) ? dateParam : todayKey

  const viewParam = pick(sp.view)
  const view: View = (VIEWS as readonly string[]).includes(viewParam)
    ? (viewParam as View)
    : isMobile
      ? 'today'
      : 'month'

  const typeParam = pick(sp.type)
  const filters: CalendarFilters = {
    type: (EVENT_TYPES as readonly string[]).includes(typeParam) ? typeParam : '',
    assignee: pick(sp.assignee),
    scope: ['tnr', 'manual'].includes(pick(sp.scope)) ? pick(sp.scope) : '',
  }

  const supabase = await createClient()

  const hasFilter = Boolean(filters.type || filters.assignee || filters.scope)

  async function loadRange(startIso: string, endIso: string): Promise<AppEvent[]> {
    if (!hasFilter) return fetchEventsInRange(startIso, endIso)
    let q = supabase
      .from('events')
      .select('*')
      .gte('starts_at', startIso)
      .lt('starts_at', endIso)
      .neq('status', '취소')
      .order('starts_at', { ascending: true })
      .limit(1000)
    if (filters.type) q = q.eq('type', filters.type)
    if (filters.assignee) q = q.eq('assignee_id', filters.assignee)
    if (filters.scope === 'tnr') q = q.not('case_id', 'is', null)
    if (filters.scope === 'manual') q = q.is('case_id', null)
    const { data } = await q
    return (data ?? []) as AppEvent[]
  }

  async function loadOverdueBefore(beforeIso: string): Promise<AppEvent[]> {
    if (!hasFilter) return fetchOverdueEvents(nowIso, 100)
    let q = supabase
      .from('events')
      .select('*')
      .eq('status', '예정')
      .lt('starts_at', beforeIso)
      .order('starts_at', { ascending: true })
      .limit(100)
    if (filters.type) q = q.eq('type', filters.type)
    if (filters.assignee) q = q.eq('assignee_id', filters.assignee)
    if (filters.scope === 'tnr') q = q.not('case_id', 'is', null)
    if (filters.scope === 'manual') q = q.is('case_id', null)
    const { data } = await q
    return (data ?? []) as AppEvent[]
  }

  // ---------- 기간 계산 ----------
  let startIso: string
  let endIso: string
  const showOverdue = view === 'today' && date === todayKey

  if (view === 'month') {
    const monthKey = isValidMonthKey(date.slice(0, 7)) ? date.slice(0, 7) : todayKey.slice(0, 7)
    const gridStart = monthGridStart(monthKey)
    const { start } = kstDayRange(gridStart)
    const { end } = kstDayRange(addDaysKey(gridStart, 41))
    startIso = start
    endIso = end
  } else if (view === 'week') {
    const weekStart = addDaysKey(date, -weekdayIndexFromKey(date))
    startIso = kstDayRange(weekStart).start
    endIso = kstDayRange(addDaysKey(weekStart, 6)).end
  } else if (view === 'list') {
    startIso = kstDayRange(date).start
    endIso = kstDayRange(addDaysKey(date, 29)).end
  } else {
    const r = kstDayRange(date)
    startIso = r.start
    endIso = r.end
  }

  const [rawEvents, profiles, cases, overdueRaw] = await Promise.all([
    loadRange(startIso, endIso),
    fetchProfiles(),
    fetchCaseLites(),
    showOverdue ? loadOverdueBefore(startIso) : Promise.resolve([] as AppEvent[]),
  ])

  const lookups = {
    profiles,
    cases,
    traps: [] as { id: string; code: string; alias: string | null }[],
  }
  const events = enrichEvents(rawEvents, lookups).filter((e) => e.status !== '취소')
  const overdue = enrichEvents(overdueRaw, lookups)

  const initialNew = pick(sp.new) === '1'

  return (
    <div className="no-print">
      <CalendarView
        view={view}
        date={date}
        todayKey={todayKey}
        nowIso={nowIso}
        events={events}
        overdue={overdue}
        profiles={profiles}
        cases={cases}
        filters={filters}
        initialNew={initialNew}
      />
    </div>
  )
}
