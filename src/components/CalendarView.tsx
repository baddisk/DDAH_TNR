'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Icon } from './Icons'
import { PageHeader } from './ui'
import { EventRow, EventDot } from './EventCard'
import { EventDetailSheet, EventCreateSheet } from './EventDetailSheet'
import { EVENT_TYPE_STYLE } from '@/lib/constants'
import {
  addDaysKey,
  addMonthsKey,
  fmtDateFullKey,
  fmtDateKeyWithYear,
  fmtTime,
  isValidMonthKey,
  kstDateKey,
  monthGridStart,
  monthRange,
  weekdayIndexFromKey,
} from '@/lib/format'
import { EVENT_TYPES, type CaseLite, type EventType, type EventView, type Profile } from '@/lib/types'

type View = 'today' | 'list' | 'week' | 'month'

const VIEWS: { key: View; label: string }[] = [
  { key: 'today', label: '오늘' },
  { key: 'list', label: '목록' },
  { key: 'week', label: '주간' },
  { key: 'month', label: '월간' },
]

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const

export type CalendarFilters = { type: string; assignee: string; scope: string }

export function CalendarView({
  view,
  date,
  todayKey,
  nowIso,
  events,
  overdue,
  profiles,
  cases,
  filters,
  initialNew,
}: {
  view: View
  date: string
  todayKey: string
  nowIso: string
  events: EventView[]
  overdue: EventView[]
  profiles: Profile[]
  cases: CaseLite[]
  filters: CalendarFilters
  initialNew: boolean
}) {
  const router = useRouter()
  const [selected, setSelected] = useState<EventView | null>(null)
  const [createOpen, setCreateOpen] = useState(initialNew)
  const [createDate, setCreateDate] = useState(date)
  const [selectedDay, setSelectedDay] = useState(date)

  // 기간 이동(월 변경 등) 시 선택한 날짜를 새 기준일로 맞춤
  useEffect(() => {
    setSelectedDay(date)
  }, [date])

  function hrefFor(o: {
    view?: View
    date?: string
    type?: string
    assignee?: string
    scope?: string
  }): string {
    const params = new URLSearchParams()
    params.set('view', o.view ?? view)
    params.set('date', o.date ?? date)
    const t = o.type ?? filters.type
    const a = o.assignee ?? filters.assignee
    const s = o.scope ?? filters.scope
    if (t) params.set('type', t)
    if (a) params.set('assignee', a)
    if (s) params.set('scope', s)
    return `/calendar?${params.toString()}`
  }

  function pushFilter(key: 'type' | 'assignee' | 'scope', value: string) {
    router.push(hrefFor({ [key]: value }))
  }

  function openCreate(day?: string) {
    setCreateDate(day ?? date)
    setCreateOpen(true)
  }

  function closeCreate() {
    setCreateOpen(false)
    if (initialNew) router.replace(hrefFor({}))
  }

  const hasFilters = Boolean(filters.type || filters.assignee || filters.scope)
  const activePeople = profiles.filter((p) => p.active)

  // ---------- 네비게이션 계산 ----------
  let prevDate: string
  let nextDate: string
  let navTitle: string
  let resetLabel = '오늘'
  let resetDate = todayKey
  if (view === 'month') {
    const monthKey = isValidMonthKey(date.slice(0, 7)) ? date.slice(0, 7) : todayKey.slice(0, 7)
    prevDate = `${addMonthsKey(monthKey, -1)}-01`
    nextDate = `${addMonthsKey(monthKey, 1)}-01`
    navTitle = monthRange(monthKey).label
    resetLabel = '이번 달'
  } else if (view === 'week') {
    const weekStart = addDaysKey(date, -weekdayIndexFromKey(date))
    prevDate = addDaysKey(weekStart, -7)
    nextDate = addDaysKey(weekStart, 7)
    navTitle = `${fmtDateFullKey(weekStart)} ~ ${fmtDateFullKey(addDaysKey(weekStart, 6))}`
    resetLabel = '이번 주'
  } else if (view === 'list') {
    prevDate = addDaysKey(date, -7)
    nextDate = addDaysKey(date, 7)
    navTitle = `${fmtDateKeyWithYear(date)}부터 30일`
    resetLabel = '오늘부터'
  } else {
    prevDate = addDaysKey(date, -1)
    nextDate = addDaysKey(date, 1)
    navTitle = fmtDateKeyWithYear(date)
  }

  const isCurrentNav =
    view === 'month'
      ? date.slice(0, 7) === todayKey.slice(0, 7)
      : view === 'week'
        ? addDaysKey(date, -weekdayIndexFromKey(date)) === addDaysKey(todayKey, -weekdayIndexFromKey(todayKey))
        : view === 'list'
          ? date === todayKey
          : date === todayKey

  return (
    <div>
      <PageHeader title="일정" subtitle="TNR 자동 일정과 직접 잡은 일정을 한 곳에서 확인합니다.">
        <button type="button" onClick={() => openCreate()} className="btn btn-primary">
          <Icon name="plus" className="h-4 w-4" />
          일정 추가
        </button>
      </PageHeader>

      <div className="space-y-3">
        {/* ---------- 보기 전환 ---------- */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            {VIEWS.map((v) => {
              const active = v.key === view
              return (
                <Link
                  key={v.key}
                  href={hrefFor({ view: v.key })}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex min-h-[40px] items-center rounded-lg px-4 text-sm font-bold transition ${
                    active ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {v.label}
                </Link>
              )
            })}
          </div>
          <p className="hidden text-xs text-slate-400 sm:block">시간은 모두 한국 시간(KST) 기준입니다.</p>
        </div>

        {/* ---------- 필터 ---------- */}
        <div className="card grid grid-cols-2 gap-2.5 p-3 sm:grid-cols-4 sm:items-end sm:gap-3 sm:p-4">
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-slate-500">구분</span>
            <select
              className="input !min-h-[44px] !py-2 text-sm"
              value={filters.scope}
              onChange={(e) => pushFilter('scope', e.target.value)}
              aria-label="TNR 연결 여부 필터"
            >
              <option value="">전체</option>
              <option value="tnr">TNR 건 연결됨</option>
              <option value="manual">연결 없음</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-slate-500">유형</span>
            <select
              className="input !min-h-[44px] !py-2 text-sm"
              value={filters.type}
              onChange={(e) => pushFilter('type', e.target.value)}
              aria-label="일정 유형 필터"
            >
              <option value="">전체</option>
              {EVENT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-slate-500">담당자</span>
            <select
              className="input !min-h-[44px] !py-2 text-sm"
              value={filters.assignee}
              onChange={(e) => pushFilter('assignee', e.target.value)}
              aria-label="담당자 필터"
            >
              <option value="">전체</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.active ? '' : ' (비활성)'}
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end">
            {hasFilters ? (
              <Link href={hrefFor({ type: '', assignee: '', scope: '' })} className="btn btn-secondary w-full !min-h-[44px] !py-2 text-sm">
                <Icon name="x" className="h-4 w-4" />
                필터 초기화
              </Link>
            ) : (
              <div className="hidden w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-200 px-3 py-2.5 text-xs text-slate-400 sm:flex">
                <Icon name="filter" className="h-3.5 w-3.5" />
                필터 없음
              </div>
            )}
          </div>
        </div>

        {/* ---------- 기간 이동 ---------- */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-2.5 py-2 shadow-sm sm:px-3">
          <div className="flex min-w-0 flex-1 items-center gap-1">
            <Link href={hrefFor({ date: prevDate })} aria-label="이전 기간" className="rounded-lg p-2.5 text-slate-500 hover:bg-slate-100">
              <Icon name="chevronLeft" />
            </Link>
            <h2 className="min-w-0 flex-1 text-center text-sm font-extrabold tracking-tight text-slate-900 sm:text-base">
              {navTitle}
            </h2>
            <Link href={hrefFor({ date: nextDate })} aria-label="다음 기간" className="rounded-lg p-2.5 text-slate-500 hover:bg-slate-100">
              <Icon name="chevronRight" />
            </Link>
          </div>
          {!isCurrentNav && (
            <Link href={hrefFor({ date: resetDate })} className="btn btn-secondary btn-sm mr-1">
              {resetLabel}
            </Link>
          )}
        </div>

        {/* ---------- 본문 ---------- */}
        {view === 'today' && (
          <TodayView
            date={date}
            todayKey={todayKey}
            nowIso={nowIso}
            events={events}
            overdue={overdue}
            onSelect={setSelected}
            onCreate={() => openCreate(date)}
          />
        )}
        {view === 'list' && <ListView events={events} nowIso={nowIso} onSelect={setSelected} onCreate={() => openCreate(date)} />}
        {view === 'week' && (
          <WeekView date={date} todayKey={todayKey} nowIso={nowIso} events={events} onSelect={setSelected} />
        )}
        {view === 'month' && (
          <MonthView
            date={date}
            todayKey={todayKey}
            nowIso={nowIso}
            events={events}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDay}
            onGoDate={(day) => router.push(hrefFor({ date: day }))}
            onSelect={setSelected}
            onCreate={(day) => openCreate(day)}
          />
        )}
      </div>

      <EventDetailSheet
        event={selected}
        onClose={() => setSelected(null)}
        profiles={profiles}
        cases={cases}
      />
      <EventCreateSheet
        open={createOpen}
        onClose={closeCreate}
        profiles={activePeople}
        cases={cases}
        defaultDate={createDate}
      />
    </div>
  )
}

/* ============================================================
   오늘 보기
   ============================================================ */

function TodayView({
  date,
  todayKey,
  nowIso,
  events,
  overdue,
  onSelect,
  onCreate,
}: {
  date: string
  todayKey: string
  nowIso: string
  events: EventView[]
  overdue: EventView[]
  onSelect: (e: EventView) => void
  onCreate: () => void
}) {
  const pending = events.filter((e) => e.status === '예정').sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  const done = events.filter((e) => e.status === '완료').sort((a, b) => a.starts_at.localeCompare(b.starts_at))

  if (overdue.length === 0 && events.length === 0) {
    return (
      <div className="card px-4 py-12 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <Icon name="calendar" className="h-6 w-6" />
        </div>
        <p className="text-sm font-semibold text-slate-700">
          {date === todayKey ? '오늘은 예정된 일정이 없습니다' : `${fmtDateFullKey(date)}에는 일정이 없습니다`}
        </p>
        <p className="mt-1 text-sm text-slate-500">필요한 일정을 직접 추가해 보세요.</p>
        <button type="button" onClick={onCreate} className="btn btn-primary btn-sm mt-4">
          <Icon name="plus" className="h-4 w-4" />
          일정 추가
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {overdue.length > 0 && (
        <section className="card overflow-hidden border-rose-200">
          <div className="flex items-center justify-between gap-2 border-b border-rose-100 bg-rose-50/70 px-4 py-3 sm:px-5">
            <h3 className="flex items-center gap-2 text-[15px] font-bold text-rose-700">
              <Icon name="alert" className="h-[18px] w-[18px]" />
              기한 지남
              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-700">{overdue.length}</span>
            </h3>
          </div>
          <div className="divide-y divide-rose-100/70">
            {overdue.map((ev) => (
              <EventRow key={ev.id} event={ev} nowIso={nowIso} onClick={() => onSelect(ev)} showFullDate />
            ))}
          </div>
        </section>
      )}

      {events.length > 0 && (
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
            <h3 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
              <Icon name="calendar" className="h-[18px] w-[18px] text-emerald-600" />
              {date === todayKey ? '오늘 일정' : `${fmtDateFullKey(date)} 일정`}
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">{events.length}</span>
            </h3>
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <EventDot type="수술" /> 예정
              </span>
              <span className="inline-flex items-center gap-1">
                <EventDot type="방사" /> 완료
              </span>
            </div>
          </div>
          <div className="divide-y divide-slate-100">
            {[...pending, ...done].map((ev) => (
              <EventRow key={ev.id} event={ev} nowIso={nowIso} onClick={() => onSelect(ev)} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}

/* ============================================================
   목록 보기
   ============================================================ */

function ListView({
  events,
  nowIso,
  onSelect,
  onCreate,
}: {
  events: EventView[]
  nowIso: string
  onSelect: (e: EventView) => void
  onCreate: () => void
}) {
  if (events.length === 0) {
    return (
      <div className="card px-4 py-12 text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <Icon name="calendar" className="h-6 w-6" />
        </div>
        <p className="text-sm font-semibold text-slate-700">이 기간에는 예정된 일정이 없습니다</p>
        <p className="mt-1 text-sm text-slate-500">기간을 옮겨 보거나 새 일정을 추가해 보세요.</p>
        <button type="button" onClick={onCreate} className="btn btn-primary btn-sm mt-4">
          <Icon name="plus" className="h-4 w-4" />
          일정 추가
        </button>
      </div>
    )
  }

  const sorted = [...events].sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  const groups: { key: string; items: EventView[] }[] = []
  for (const ev of sorted) {
    const k = kstKey(ev.starts_at, nowIso)
    const last = groups[groups.length - 1]
    if (last && last.key === k) last.items.push(ev)
    else groups.push({ key: k, items: [ev] })
  }
  const todayKey = kstKey(nowIso, nowIso)

  return (
    <div className="space-y-4">
      {groups.map((g) => {
        const rel = g.key === todayKey ? '오늘' : g.key === addDaysKey(todayKey, 1) ? '내일' : ''
        return (
          <section key={g.key} className="card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/60 px-4 py-2.5 sm:px-5">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-800">
                {fmtDateFullKey(g.key)}
                {rel && (
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">{rel}</span>
                )}
              </h3>
              <span className="text-xs font-semibold text-slate-500">{g.items.length}건</span>
            </div>
            <div className="divide-y divide-slate-100">
              {g.items.map((ev) => (
                <EventRow key={ev.id} event={ev} nowIso={nowIso} onClick={() => onSelect(ev)} />
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

/* ============================================================
   주간 보기
   ============================================================ */

function WeekView({
  date,
  todayKey,
  nowIso,
  events,
  onSelect,
}: {
  date: string
  todayKey: string
  nowIso: string
  events: EventView[]
  onSelect: (e: EventView) => void
}) {
  const weekStart = addDaysKey(date, -weekdayIndexFromKey(date))
  const days = Array.from({ length: 7 }, (_, i) => addDaysKey(weekStart, i))
  const byDay = new Map<string, EventView[]>()
  for (const ev of events) {
    const k = kstKey(ev.starts_at, nowIso)
    const arr = byDay.get(k) ?? []
    arr.push(ev)
    byDay.set(k, arr)
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-7 md:gap-2">
      {days.map((key, idx) => {
        const isToday = key === todayKey
        const items = (byDay.get(key) ?? []).sort((a, b) => a.starts_at.localeCompare(b.starts_at))
        const dayNum = Number(key.slice(8, 10))
        return (
          <section
            key={key}
            className={`rounded-2xl border p-3 md:min-h-[220px] md:p-2 ${
              isToday ? 'border-emerald-300 bg-emerald-50/40' : 'border-slate-200 bg-white'
            }`}
          >
            <div className="mb-2 flex items-center justify-between gap-2 md:mb-1.5 md:block md:text-center">
              <div className="flex items-center gap-2">
                <span
                  className={`text-xs font-bold ${
                    idx === 0 ? 'text-rose-500' : idx === 6 ? 'text-blue-500' : 'text-slate-500'
                  }`}
                >
                  {WEEKDAYS[idx]}
                </span>
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-extrabold md:mx-auto ${
                    isToday ? 'bg-emerald-600 text-white' : 'text-slate-900'
                  }`}
                >
                  {dayNum}
                </span>
              </div>
              <span className="text-[11px] font-semibold text-slate-400">
                {isToday ? '오늘' : `${items.length > 0 ? `${items.length}건` : ''}`}
              </span>
            </div>

            {items.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 px-2 py-2 text-center text-[11px] text-slate-300 md:py-3">
                일정 없음
              </p>
            ) : (
              <div className="space-y-1.5 md:space-y-1">
                {items.map((ev) => {
                  const style = EVENT_TYPE_STYLE[ev.type]
                  return (
                    <button
                      key={ev.id}
                      type="button"
                      onClick={() => onSelect(ev)}
                      className={`flex w-full items-start gap-2 rounded-xl border-l-4 px-2.5 py-2 text-left transition hover:brightness-95 md:flex-col md:gap-0.5 md:rounded-lg md:px-1.5 md:py-1 ${
                        style.soft
                      } ${style.border} ${ev.status === '완료' ? 'opacity-60' : ''}`}
                    >
                      <span className="shrink-0 text-[11px] font-extrabold tabular-nums md:text-[10px]">
                        {ev.all_day ? '종일' : fmtTime(ev.starts_at)}
                      </span>
                      <span
                        className={`min-w-0 flex-1 text-xs font-bold leading-snug md:line-clamp-2 md:text-[11px] ${
                          ev.status === '완료' ? 'line-through' : ''
                        }`}
                      >
                        {ev.auto && <span className="mr-0.5 text-[10px] font-extrabold opacity-60">자동</span>}
                        {ev.title}
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}

/* ============================================================
   월간 보기
   ============================================================ */

function MonthView({
  date,
  todayKey,
  nowIso,
  events,
  selectedDay,
  onSelectDay,
  onGoDate,
  onSelect,
  onCreate,
}: {
  date: string
  todayKey: string
  nowIso: string
  events: EventView[]
  selectedDay: string
  onSelectDay: (key: string) => void
  onGoDate: (day: string) => void
  onSelect: (e: EventView) => void
  onCreate: (day: string) => void
}) {
  const monthKey = isValidMonthKey(date.slice(0, 7)) ? date.slice(0, 7) : todayKey.slice(0, 7)
  const gridStart = monthGridStart(monthKey)
  const cells = Array.from({ length: 42 }, (_, i) => addDaysKey(gridStart, i))
  const byDay = new Map<string, EventView[]>()
  for (const ev of events) {
    const k = kstKey(ev.starts_at, nowIso)
    const arr = byDay.get(k) ?? []
    arr.push(ev)
    byDay.set(k, arr)
  }
  const selectedEvents = (byDay.get(selectedDay) ?? []).slice().sort((a, b) => a.starts_at.localeCompare(b.starts_at))

  return (
    <div className="space-y-4">
      <div className="card overflow-hidden p-2 sm:p-3">
        <div className="grid grid-cols-7 pb-1">
          {WEEKDAYS.map((w, i) => (
            <div
              key={w}
              className={`py-1 text-center text-[11px] font-bold sm:text-xs ${
                i === 0 ? 'text-rose-500' : i === 6 ? 'text-blue-500' : 'text-slate-500'
              }`}
            >
              {w}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {cells.map((key) => {
            const wd = weekdayIndexFromKey(key)
            const inMonth = key.slice(0, 7) === monthKey
            const isToday = key === todayKey
            const isSelected = key === selectedDay
            const items = (byDay.get(key) ?? []).slice().sort((a, b) => a.starts_at.localeCompare(b.starts_at))
            const selectCell = () => {
              if (inMonth) onSelectDay(key)
              else onGoDate(key)
            }
            return (
              <div
                key={key}
                role="button"
                tabIndex={0}
                aria-label={inMonth ? `${fmtDateFullKey(key)} 선택` : `${fmtDateFullKey(key)}(으)로 이동`}
                aria-pressed={inMonth ? isSelected : undefined}
                onClick={selectCell}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    selectCell()
                  }
                }}
                className={`flex min-h-[72px] cursor-pointer flex-col rounded-xl border p-1 text-left transition sm:min-h-[112px] sm:p-1.5 ${
                  isSelected
                    ? 'border-emerald-500 bg-emerald-50/50 ring-2 ring-emerald-500/15'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                } ${inMonth ? '' : 'opacity-40'}`}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                      isToday
                        ? 'bg-emerald-600 text-white'
                        : wd === 0
                          ? 'text-rose-500'
                          : wd === 6
                            ? 'text-blue-500'
                            : 'text-slate-700'
                    }`}
                  >
                    {Number(key.slice(8, 10))}
                  </span>
                  {items.length > 0 && (
                    <span className="text-[10px] font-bold text-slate-400 sm:hidden">{items.length}</span>
                  )}
                </div>

                {/* 모바일: 색 점 */}
                <div className="mt-1 flex flex-wrap gap-0.5 sm:hidden">
                  {items.slice(0, 4).map((ev) => (
                    <EventDot key={ev.id} type={ev.type} className="h-1.5 w-1.5" />
                  ))}
                </div>

                {/* 데스크톱: 일정 칩 */}
                <div className="mt-1 hidden w-full flex-col gap-0.5 sm:flex">
                  {items.slice(0, 3).map((ev) => {
                    const style = EVENT_TYPE_STYLE[ev.type]
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          onSelect(ev)
                        }}
                        className={`w-full truncate rounded-md px-1.5 py-0.5 text-left text-[11px] font-semibold transition hover:brightness-95 ${
                          style.soft
                        } ${ev.status === '완료' ? 'line-through opacity-60' : ''}`}
                        title={ev.title}
                      >
                        {ev.all_day ? '' : `${fmtTime(ev.starts_at)} `}
                        {ev.title}
                      </button>
                    )
                  })}
                  {items.length > 3 && (
                    <span className="px-1 text-[10px] font-bold text-slate-400">+{items.length - 3}건 더</span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1.5 pb-1 pt-3 text-[11px] text-slate-500">
          {(['포획틀 설치', '점검·수거', '병원 이송', '수술', '방사', '후속 연락', '세척·소독', '기타'] as EventType[]).map(
            (t) => (
              <span key={t} className="inline-flex items-center gap-1">
                <EventDot type={t} className="h-2 w-2" />
                {t}
              </span>
            ),
          )}
        </div>
      </div>

      {/* 선택한 날짜의 일정 목록 */}
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
            {fmtDateFullKey(selectedDay)}
            {selectedDay === todayKey && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">오늘</span>
            )}
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
              {selectedEvents.length}
            </span>
          </h3>
          <button type="button" onClick={() => onCreate(selectedDay)} className="btn btn-secondary btn-sm">
            <Icon name="plus" className="h-4 w-4" />
            이 날 일정 추가
          </button>
        </div>
        {selectedEvents.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-slate-500">선택한 날짜에 일정이 없습니다.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {selectedEvents.map((ev) => (
              <EventRow key={ev.id} event={ev} nowIso={nowIso} onClick={() => onSelect(ev)} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

/** ISO → KST date key */
function kstKey(iso: string, _now: string): string {
  return kstDateKey(iso)
}
