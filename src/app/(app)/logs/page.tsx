import Link from 'next/link'
import { requireProfile } from '@/lib/auth'
import { fetchLookups, type Lookups } from '@/lib/queries'
import { createClient } from '@/lib/supabase/server'
import {
  addDaysKey,
  digitsOnly,
  fmtDateKeyWithYear,
  fmtDateTime,
  isValidDateKey,
  kstDateKey,
  kstDayRange,
  maskPhone,
  sanitizeSearch,
  todayKeyKst,
} from '@/lib/format'
import {
  CATEGORIES,
  CHANNELS,
  LOG_STATUSES,
  type ContactLog,
  type DailyNote,
} from '@/lib/types'
import { Icon } from '@/components/Icons'
import { LogStatusBadge, PageHeader } from '@/components/ui'
import { LogDayClient, type DayLog } from './LogDayClient'

export const metadata = { title: '통화·메시지 일지' }

type SP = Record<string, string | string[] | undefined>

function pick(v: string | string[] | undefined): string {
  return typeof v === 'string' ? v : ''
}

const CHANNEL_EMOJI: Record<string, string> = {
  전화: '📞',
  문자: '💬',
  카카오톡: '💬',
  방문: '🚪',
  기타: '📝',
}

export default async function LogsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams
  const tab = pick(sp.tab) === 'all' ? 'all' : 'date'
  // 조회 시작만 해 두고, 일지 쿼리와 병렬로 기다립니다. (하위 컴포넌트에서 Promise.all)
  const lookupsPromise = fetchLookups()

  const dateParam = pick(sp.date)
  const dateKey = isValidDateKey(dateParam) ? dateParam : todayKeyKst()

  return (
    <div>
      <PageHeader
        title="통화·메시지 일지"
        subtitle="받은 연락과 보낸 연락을 기록하고, 후속 일정까지 한 번에 잡습니다."
      >
        <Link
          href={tab === 'all' ? '/logs/new' : `/logs/new?date=${dateKey}`}
          className="btn btn-primary"
        >
          <Icon name="plus" className="h-4 w-4" />
          새 일지
        </Link>
      </PageHeader>

      <div className="mb-4 inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
        <Link
          href={`/logs?date=${dateKey}`}
          className={`inline-flex min-h-[40px] items-center rounded-lg px-4 text-sm font-bold transition ${
            tab === 'date' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          날짜별 보기
        </Link>
        <Link
          href="/logs?tab=all"
          className={`inline-flex min-h-[40px] items-center rounded-lg px-4 text-sm font-bold transition ${
            tab === 'all' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          전체 목록
        </Link>
      </div>

      {tab === 'all' ? (
        <AllLogs sp={sp} lookupsPromise={lookupsPromise} />
      ) : (
        <DayLogs dateKey={dateKey} lookupsPromise={lookupsPromise} />
      )}
    </div>
  )
}

/* ============================================================
   날짜별 보기
   ============================================================ */

async function DayLogs({ dateKey, lookupsPromise }: { dateKey: string; lookupsPromise: Promise<Lookups> }) {
  const supabase = await createClient()
  const todayKey = todayKeyKst()
  const range = kstDayRange(dateKey)

  const [lookups, logsRes, noteRes] = await Promise.all([
    lookupsPromise,
    supabase
      .from('contact_logs')
      .select('*')
      .is('deleted_at', null)
      .gte('occurred_at', range.start)
      .lt('occurred_at', range.end)
      .order('occurred_at', { ascending: true }),
    supabase.from('daily_notes').select('*').eq('note_date', dateKey).maybeSingle(),
  ])

  const profileMap = new Map(lookups.profiles.map((p) => [p.id, p]))
  const caseMap = new Map(lookups.cases.map((c) => [c.id, c]))
  const logs = ((logsRes.data ?? []) as ContactLog[]).map<DayLog>((log) => {
    const c = log.case_id ? caseMap.get(log.case_id) : undefined
    return {
      id: log.id,
      occurred_at: log.occurred_at,
      channel: log.channel,
      direction: log.direction,
      contact_name: log.contact_name,
      contact_phone: log.contact_phone,
      category: log.category,
      content: log.content,
      status: log.status,
      assigneeName: log.assignee_id ? profileMap.get(log.assignee_id)?.name ?? '' : '',
      caseLabel: c ? `${c.case_no} · ${c.site_name}` : '',
      caseId: log.case_id,
      followUpAt: log.follow_up_at,
      followUpDone: log.follow_up_done,
    }
  })

  const note = (noteRes.data as DailyNote | null) ?? null
  const noteUpdatedByName = note?.updated_by ? profileMap.get(note.updated_by)?.name ?? null : null

  const prevKey = addDaysKey(dateKey, -1)
  const nextKey = addDaysKey(dateKey, 1)

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-2">
        <Link href={`/logs?date=${prevKey}`} aria-label="이전 날" className="btn btn-secondary px-3">
          <Icon name="chevronLeft" />
        </Link>
        <div className="text-center">
          <p className="text-base font-extrabold tracking-tight text-slate-900">{fmtDateKeyWithYear(dateKey)}</p>
          {dateKey === todayKey && <p className="text-xs font-bold text-emerald-600">오늘</p>}
        </div>
        <div className="flex items-center gap-1.5">
          {dateKey !== todayKey && (
            <Link href="/logs" className="btn btn-secondary btn-sm">
              오늘
            </Link>
          )}
          <Link href={`/logs?date=${nextKey}`} aria-label="다음 날" className="btn btn-secondary px-3">
            <Icon name="chevronRight" />
          </Link>
        </div>
      </div>

      <LogDayClient
        key={dateKey}
        dateKey={dateKey}
        todayKey={todayKey}
        logs={logs}
        note={note?.content ?? ''}
        noteUpdatedByName={noteUpdatedByName}
      />
    </>
  )
}

/* ============================================================
   전체 목록 + 검색·필터
   ============================================================ */

const PAGE_SIZE = 20

async function AllLogs({ sp, lookupsPromise }: { sp: SP; lookupsPromise: Promise<Lookups> }) {
  const supabase = await createClient()

  const q = pick(sp.q).trim()
  const channel = pick(sp.channel)
  const category = pick(sp.category)
  const status = pick(sp.status)
  const assignee = pick(sp.assignee)
  const linked = pick(sp.linked)
  const from = isValidDateKey(pick(sp.from)) ? pick(sp.from) : ''
  const to = isValidDateKey(pick(sp.to)) ? pick(sp.to) : ''
  const pageRaw = Number(pick(sp.page) || '1')
  const page = Number.isFinite(pageRaw) && pageRaw >= 1 ? Math.floor(pageRaw) : 1

  function allHref(overrides: Record<string, string | number | undefined>): string {
    const params = new URLSearchParams()
    params.set('tab', 'all')
    const merged: Record<string, string | number | undefined> = {
      q,
      channel,
      category,
      status,
      assignee,
      linked,
      from,
      to,
      page,
      ...overrides,
    }
    for (const [k, v] of Object.entries(merged)) {
      if (v === undefined || v === null || String(v) === '') continue
      if (k === 'page' && String(v) === '1') continue
      params.set(k, String(v))
    }
    return `/logs?${params.toString()}`
  }

  let qb = supabase
    .from('contact_logs')
    .select('*', { count: 'exact' })
    .is('deleted_at', null)

  if (q) {
    const safe = sanitizeSearch(q)
    const digits = digitsOnly(q)
    const orParts: string[] = []
    if (safe) {
      orParts.push(`content.ilike.%${safe}%`, `contact_name.ilike.%${safe}%`)
    }
    if (digits.length >= 3) {
      orParts.push(`phone_digits.ilike.%${digits}%`)
    }
    if (orParts.length > 0) qb = qb.or(orParts.join(','))
  }
  if (channel) qb = qb.eq('channel', channel)
  if (category) qb = qb.eq('category', category)
  if (status) qb = qb.eq('status', status)
  if (assignee) qb = qb.eq('assignee_id', assignee)
  if (linked === 'yes') qb = qb.not('case_id', 'is', null)
  if (linked === 'no') qb = qb.is('case_id', null)
  if (from) qb = qb.gte('occurred_at', kstDayRange(from).start)
  if (to) qb = qb.lt('occurred_at', kstDayRange(to).end)

  const fromIdx = (page - 1) * PAGE_SIZE
  const [lookups, { data, count, error }] = await Promise.all([
    lookupsPromise,
    qb.order('occurred_at', { ascending: false }).range(fromIdx, fromIdx + PAGE_SIZE - 1),
  ])

  const logs = (data ?? []) as ContactLog[]
  const total = count ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const profileMap = new Map(lookups.profiles.map((p) => [p.id, p]))
  const caseMap = new Map(lookups.cases.map((c) => [c.id, c]))

  const activeFilters = [channel, category, status, assignee, linked, from, to].filter(Boolean).length + (q ? 1 : 0)

  // 페이지 번호 창
  const windowStart = Math.max(1, Math.min(page - 2, totalPages - 4))
  const windowEnd = Math.min(totalPages, Math.max(page + 2, windowStart + 4))
  const pageNumbers: number[] = []
  for (let p = windowStart; p <= windowEnd; p++) pageNumbers.push(p)

  return (
    <div>
      <details
        key={allHref({})}
        open={activeFilters > 0}
        className="card mb-4 overflow-hidden"
      >
        <summary className="flex min-h-[48px] cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-bold text-slate-800 hover:bg-slate-50 sm:px-5 [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2">
            <Icon name="filter" className="h-4 w-4 text-emerald-600" />
            검색·필터
            {activeFilters > 0 && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                {activeFilters}개 적용 중
              </span>
            )}
          </span>
          <Icon name="chevronDown" className="h-4 w-4 text-slate-400" />
        </summary>
        <form method="get" action="/logs" className="space-y-3 border-t border-slate-100 p-4 sm:p-5">
          <input type="hidden" name="tab" value="all" />
          <label className="block">
            <span className="label">검색어</span>
            <input
              className="input"
              type="search"
              name="q"
              defaultValue={q}
              placeholder="내용, 이름, 전화번호(숫자만 또는 일부)"
            />
          </label>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="block">
              <span className="label">채널</span>
              <select className="input" name="channel" defaultValue={channel}>
                <option value="">전체</option>
                {CHANNELS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">분류</span>
              <select className="input" name="category" defaultValue={category}>
                <option value="">전체</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">처리 상태</span>
              <select className="input" name="status" defaultValue={status}>
                <option value="">전체</option>
                {LOG_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">담당자</span>
              <select className="input" name="assignee" defaultValue={assignee}>
                <option value="">전체</option>
                {lookups.profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.active ? '' : ' (비활성)'}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">TNR 연결</span>
              <select className="input" name="linked" defaultValue={linked}>
                <option value="">전체</option>
                <option value="yes">연결됨</option>
                <option value="no">연결 안 됨</option>
              </select>
            </label>
            <label className="block">
              <span className="label">시작일</span>
              <input className="input" type="date" name="from" defaultValue={from} />
            </label>
            <label className="block">
              <span className="label">종료일</span>
              <input className="input" type="date" name="to" defaultValue={to} />
            </label>
            <div className="flex items-end gap-2">
              <button type="submit" className="btn btn-primary flex-1">
                검색
              </button>
              <Link href="/logs?tab=all" className="btn btn-secondary px-3">
                초기화
              </Link>
            </div>
          </div>
        </form>
      </details>

      <p className="mb-2.5 text-sm text-slate-600">
        총 <b className="font-bold text-slate-900">{total}</b>건
        {totalPages > 1 && (
          <span className="text-slate-400">
            {' '}
            · {page} / {totalPages} 페이지
          </span>
        )}
      </p>

      {error && (
        <p className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
          목록을 불러오지 못했습니다: {error.message}
        </p>
      )}

      {logs.length === 0 ? (
        <div className="card">
          <div className="px-4 py-12 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Icon name="search" className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-slate-700">
              {activeFilters > 0 ? '조건에 맞는 일지가 없습니다' : '아직 기록한 일지가 없습니다'}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {activeFilters > 0 ? '검색어나 필터를 바꿔 다시 시도해 보세요.' : '전화·문자 내용을 빠르게 남겨 보세요.'}
            </p>
            <div className="mt-4">
              {activeFilters > 0 ? (
                <Link href="/logs?tab=all" className="btn btn-secondary btn-sm">
                  필터 초기화
                </Link>
              ) : (
                <Link href="/logs/new" className="btn btn-primary btn-sm">
                  <Icon name="plus" className="h-4 w-4" />
                  첫 일지 작성
                </Link>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <ul>
            {logs.map((log) => {
              const assigneeProfile = log.assignee_id ? profileMap.get(log.assignee_id) : undefined
              const c = log.case_id ? caseMap.get(log.case_id) : undefined
              const followPending = log.follow_up_at && !log.follow_up_done
              return (
                <li key={log.id} className="border-b border-slate-100 last:border-0">
                  <div className="px-4 py-3.5 sm:px-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span className="font-bold text-slate-700">{fmtDateTime(log.occurred_at)}</span>
                        <span>
                          {CHANNEL_EMOJI[log.channel] ?? '📝'} {log.channel} · {log.direction}
                        </span>
                        <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-800">
                          {log.category}
                        </span>
                      </div>
                      <LogStatusBadge status={log.status} />
                    </div>

                    <p className="mt-1.5 text-sm font-bold text-slate-900">
                      <Link href={`/logs/${log.id}`} className="hover:text-emerald-700 hover:underline">
                        {log.contact_name || '이름 없음'}
                      </Link>
                      {log.contact_phone && (
                        <span className="ml-2 text-xs font-medium text-slate-500">{maskPhone(log.contact_phone)}</span>
                      )}
                    </p>
                    <p className="mt-1 line-clamp-3 whitespace-pre-line break-words text-sm leading-relaxed text-slate-600">
                      {log.content}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        {assigneeProfile && (
                          <span className="inline-flex items-center gap-1">
                            <Icon name="user" className="h-3.5 w-3.5" />
                            {assigneeProfile.name}
                          </span>
                        )}
                        {c && (
                          <Link href={`/tnr/${c.id}`} className="font-semibold text-emerald-700 hover:underline">
                            {c.case_no} · {c.site_name}
                          </Link>
                        )}
                        {followPending && (
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                            <Icon name="clock" className="h-3.5 w-3.5" />
                            후속 {fmtDateTime(log.follow_up_at)}
                          </span>
                        )}
                      </div>
                      <Link
                        href={`/logs/${log.id}`}
                        className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-50"
                      >
                        상세·수정 →
                      </Link>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {totalPages > 1 && (
        <nav className="mt-5 flex items-center justify-center gap-1.5" aria-label="페이지 이동">
          {page > 1 ? (
            <Link href={allHref({ page: page - 1 })} className="btn btn-secondary btn-sm px-3" aria-label="이전 페이지">
              <Icon name="chevronLeft" className="h-4 w-4" />
            </Link>
          ) : (
            <span className="btn btn-secondary btn-sm px-3 pointer-events-none opacity-40">
              <Icon name="chevronLeft" className="h-4 w-4" />
            </span>
          )}
          {pageNumbers.map((p) => (
            <Link
              key={p}
              href={allHref({ page: p })}
              aria-current={p === page ? 'page' : undefined}
              className={`inline-flex h-9 min-w-[36px] items-center justify-center rounded-lg px-2 text-sm font-bold ${
                p === page
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {p}
            </Link>
          ))}
          {page < totalPages ? (
            <Link href={allHref({ page: page + 1 })} className="btn btn-secondary btn-sm px-3" aria-label="다음 페이지">
              <Icon name="chevronRight" className="h-4 w-4" />
            </Link>
          ) : (
            <span className="btn btn-secondary btn-sm px-3 pointer-events-none opacity-40">
              <Icon name="chevronRight" className="h-4 w-4" />
            </span>
          )}
        </nav>
      )}
    </div>
  )
}
