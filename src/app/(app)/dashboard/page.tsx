import Link from 'next/link'
import { requireProfile } from '@/lib/auth'
import {
  enrichEvents,
  fetchEventsInRange,
  fetchLookups,
  fetchOverdueEvents,
  fetchTraps,
} from '@/lib/queries'
import {
  elapsedText,
  fmtDateFullKey,
  fmtEventTime,
  greetingKst,
  kstDateKey,
  kstDayRange,
  maskPhone,
  relativeText,
} from '@/lib/format'
import { isOpenCase } from '@/lib/constants'
import { Icon } from '@/components/Icons'
import {
  Badge,
  CardHeader,
  CaseStatusBadge,
  EmptyState,
  LogStatusBadge,
  TrapStatusBadge,
} from '@/components/ui'
import { TodayList } from '@/components/TodayList'
import type { AppEvent, ContactLog } from '@/lib/types'

export const metadata = { title: '대시보드' }

const CHANNEL_EMOJI: Record<string, string> = {
  전화: '📞',
  문자: '💬',
  카카오톡: '💬',
  방문: '🚪',
  기타: '📝',
}

export default async function DashboardPage() {
  const { supabase, profile } = await requireProfile()

  const now = new Date()
  const nowIso = now.toISOString()
  const todayKey = kstDateKey(now)
  const range = kstDayRange(todayKey)

  const [lookups, overdueRaw, todayRaw, traps, recentLogsRes, unresolvedRes, checkEventsRes] = await Promise.all([
    fetchLookups(),
    fetchOverdueEvents(nowIso, 30),
    fetchEventsInRange(range.start, range.end),
    fetchTraps(),
    supabase
      .from('contact_logs')
      .select('*')
      .is('deleted_at', null)
      .order('occurred_at', { ascending: false })
      .limit(5),
    supabase
      .from('contact_logs')
      .select('id', { count: 'exact', head: true })
      .is('deleted_at', null)
      .eq('status', '미처리'),
    supabase
      .from('events')
      .select('*')
      .eq('status', '예정')
      .eq('type', '점검·수거')
      .order('starts_at', { ascending: true })
      .limit(500),
  ])

  const overdue = enrichEvents(overdueRaw, lookups)
  const todayAll = enrichEvents(todayRaw, lookups)
  const todayPending = todayAll.filter((e) => e.status === '예정' && e.starts_at >= nowIso)
  const todayCompleted = todayAll.filter((e) => e.status === '완료').length
  const overdueTodayCount = overdue.filter((e) => kstDateKey(e.starts_at) === todayKey).length
  const unresolvedCount = unresolvedRes.count ?? 0

  // 설치 중(현장 설치 + 회수·운반 중) 포획틀
  const activeTraps = traps.filter((t) => t.status === '설치됨' || t.status === '회수·운반 중')
  const availableTrapsCount = traps.filter((t) => t.status === '사용 가능').length
  const activeTrapIds = new Set(activeTraps.map((t) => t.id))

  // 설치 중 포획틀의 다음 점검 일정 (초기 병렬 조회 결과에서 필터)
  const checkEvents = ((checkEventsRes.data ?? []) as AppEvent[]).filter(
    (e) => e.trap_id && activeTrapIds.has(e.trap_id),
  )

  const caseMap = new Map(lookups.cases.map((c) => [c.id, c]))
  const trapRows = activeTraps
    .map((trap) => {
      const c = trap.current_case_id ? caseMap.get(trap.current_case_id) : undefined
      const nextCheck = checkEvents.find((e) => e.trap_id === trap.id) ?? null
      const stale = now.getTime() - new Date(trap.last_changed_at).getTime() >= 24 * 60 * 60 * 1000
      return { trap, case: c ?? null, nextCheck, stale }
    })
    .sort((a, b) => {
      // 오래 방치된 순
      return new Date(a.trap.last_changed_at).getTime() - new Date(b.trap.last_changed_at).getTime()
    })

  const recentLogs = (recentLogsRes.data ?? []) as ContactLog[]
  const profileMap = new Map(lookups.profiles.map((p) => [p.id, p]))
  const openCases = lookups.cases.filter((c) => isOpenCase(c.status))

  return (
    <div className="space-y-5">
      {/* ---------- 인사 헤더 ---------- */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-emerald-700">{fmtDateFullKey(todayKey)}</p>
          <h1 className="mt-0.5 text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            {profile.name}님, {greetingKst(now)}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/tnr/new" className="btn btn-secondary hidden sm:inline-flex">
            <Icon name="paw" className="h-4 w-4" />
            TNR 건 등록
          </Link>
          <Link href="/logs/new" className="btn btn-primary">
            <Icon name="plus" className="h-4 w-4" />
            통화·메시지 기록
          </Link>
        </div>
      </div>

      {/* ---------- 요약 카드 4개 ---------- */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Link
          href={`/calendar?view=today&date=${todayKey}`}
          className="card flex flex-col p-4 transition hover:border-emerald-300 hover:shadow"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">오늘 일정</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Icon name="calendar" className="h-[18px] w-[18px]" />
            </span>
          </div>
          <span className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">{todayRaw.length}</span>
          <span className="mt-0.5 text-[11px] text-slate-500">
            예정 {todayPending.length + overdueTodayCount}건 · 완료 {todayCompleted}건
          </span>
        </Link>

        <a
          href="#today"
          className={`card flex flex-col p-4 transition ${
            overdue.length > 0
              ? 'border-rose-200 bg-rose-50/60 hover:border-rose-300'
              : 'hover:border-emerald-300 hover:shadow'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className={`text-xs font-bold ${overdue.length > 0 ? 'text-rose-700' : 'text-slate-500'}`}>
              기한 지남
            </span>
            <span
              className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                overdue.length > 0 ? 'bg-rose-100 text-rose-600' : 'bg-slate-100 text-slate-500'
              }`}
            >
              <Icon name="alert" className="h-[18px] w-[18px]" />
            </span>
          </div>
          <span
            className={`mt-2 text-2xl font-extrabold tabular-nums ${
              overdue.length > 0 ? 'text-rose-600' : 'text-slate-900'
            }`}
          >
            {overdue.length}
          </span>
          <span className={`mt-0.5 text-[11px] ${overdue.length > 0 ? 'font-semibold text-rose-600' : 'text-slate-500'}`}>
            {overdue.length > 0 ? '지금 바로 처리하세요' : '지난 일정 없음'}
          </span>
        </a>

        <Link
          href="/traps"
          className="card flex flex-col p-4 transition hover:border-emerald-300 hover:shadow"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">설치 중 포획틀</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Icon name="inbox" className="h-[18px] w-[18px]" />
            </span>
          </div>
          <span className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">{trapRows.length}</span>
          <span className="mt-0.5 text-[11px] text-slate-500">사용 가능 {availableTrapsCount}대</span>
        </Link>

        <Link
          href="/logs?tab=all&status=미처리"
          className="card flex flex-col p-4 transition hover:border-emerald-300 hover:shadow"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">미처리 연락</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Icon name="phone" className="h-[18px] w-[18px]" />
            </span>
          </div>
          <span className={`mt-2 text-2xl font-extrabold tabular-nums ${unresolvedCount > 0 ? 'text-amber-700' : 'text-slate-900'}`}>
            {unresolvedCount}
          </span>
          <span className="mt-0.5 text-[11px] text-slate-500">처리 대기 일지</span>
        </Link>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="min-w-0 space-y-5 lg:col-span-2">
          {/* ---------- 오늘 할 일 ---------- */}
          <section id="today" className="card scroll-mt-20 overflow-hidden">
            <CardHeader
              title="오늘 할 일"
              count={overdue.length + todayPending.length}
              href="/calendar?view=today"
              linkLabel="일정 보기"
              icon="check"
            />
            <TodayList
              overdue={overdue}
              todayPending={todayPending}
              todayCompleted={todayCompleted}
              nowIso={nowIso}
              profiles={lookups.profiles}
              cases={lookups.cases}
            />
          </section>

          {/* ---------- 설치 중 포획틀 ---------- */}
          <section className="card overflow-hidden">
            <CardHeader title="설치 중 포획틀" count={trapRows.length} href="/traps" icon="inbox" />
            {trapRows.length === 0 ? (
              <EmptyState
                icon="inbox"
                title="현장에 나가 있는 포획틀이 없습니다"
                description="모든 포획틀이 창고에 있거나 점검 중입니다."
              />
            ) : (
              <ul>
                {trapRows.map(({ trap, case: c, nextCheck, stale }) => {
                  const nextOverdue =
                    nextCheck && new Date(nextCheck.starts_at).getTime() < now.getTime()
                  return (
                    <li
                      key={trap.id}
                      className={`flex flex-col gap-2 border-b border-slate-100 px-4 py-3.5 last:border-0 sm:flex-row sm:items-center sm:justify-between sm:px-5 ${
                        stale ? 'bg-rose-50/50' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            href={c ? `/tnr/${c.id}` : `/traps/${trap.id}`}
                            className="text-sm font-extrabold text-slate-900 hover:text-emerald-700"
                          >
                            {trap.code}
                          </Link>
                          {trap.alias && <span className="text-xs text-slate-500">{trap.alias}</span>}
                          <TrapStatusBadge status={trap.status} dot />
                          {stale && (
                            <Badge className="bg-rose-50 text-rose-700 ring-rose-200">
                              24시간 이상 변동 없음
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-slate-600">
                          {c ? (
                            <>
                              <Link href={`/tnr/${c.id}`} className="font-semibold text-slate-800 hover:underline">
                                {c.case_no}
                              </Link>{' '}
                              · {c.site_name}
                            </>
                          ) : (
                            trap.current_location || '연결된 TNR 건 없음'
                          )}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {trap.status === '설치됨' && c?.installed_at
                            ? `설치 경과 ${elapsedText(c.installed_at, now)}`
                            : `상태 변경 후 ${elapsedText(trap.last_changed_at, now)}`}
                          {trap.current_location ? ` · ${trap.current_location}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 sm:shrink-0">
                        {nextCheck ? (
                          <span
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                              nextOverdue
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            <Icon name="clock" className="h-3.5 w-3.5" />
                            다음 점검 {fmtEventTime(nextCheck.starts_at, nowIso)}
                            {nextOverdue ? ` (${relativeText(nextCheck.starts_at, nowIso)})` : ''}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800">
                            <Icon name="alert" className="h-3.5 w-3.5" />
                            점검 일정 없음
                          </span>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>

        {/* ---------- 오른쪽 컬럼 ---------- */}
        <div className="min-w-0 space-y-5">
          <section className="card overflow-hidden">
            <CardHeader title="최근 일지" href="/logs" icon="phone" />
            {recentLogs.length === 0 ? (
              <EmptyState
                icon="phone"
                title="아직 기록한 일지가 없습니다"
                description="전화·문자·방문 내용을 빠르게 남겨 보세요."
              >
                <Link href="/logs/new" className="btn btn-primary btn-sm">
                  <Icon name="plus" className="h-4 w-4" />
                  첫 일지 작성
                </Link>
              </EmptyState>
            ) : (
              <ul>
                {recentLogs.map((log) => {
                  const assignee = log.assignee_id ? profileMap.get(log.assignee_id) : undefined
                  const c = log.case_id ? caseMap.get(log.case_id) : undefined
                  return (
                    <li key={log.id} className="border-b border-slate-100 last:border-0">
                      <Link href={`/logs/${log.id}`} className="block px-4 py-3 transition hover:bg-slate-50 sm:px-5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-1.5 text-xs text-slate-500">
                            <span aria-hidden="true">{CHANNEL_EMOJI[log.channel] ?? '📝'}</span>
                            <span className="font-semibold text-slate-700">{log.channel}</span>
                            <span>· {log.direction}</span>
                            <span>· {fmtEventTime(log.occurred_at, nowIso)}</span>
                          </div>
                          <LogStatusBadge status={log.status} />
                        </div>
                        <p className="mt-1 text-sm font-bold text-slate-900">
                          {log.contact_name || '이름 없음'}
                          {log.contact_phone && (
                            <span className="ml-1.5 text-xs font-medium text-slate-500">{maskPhone(log.contact_phone)}</span>
                          )}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-[13px] leading-relaxed text-slate-600">{log.content}</p>
                        {(c || assignee) && (
                          <p className="mt-1 text-[11px] text-slate-400">
                            {c ? `${c.case_no} · ${c.site_name}` : ''}
                            {c && assignee ? ' · ' : ''}
                            {assignee ? `${assignee.name}` : ''}
                          </p>
                        )}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="card overflow-hidden">
            <CardHeader title="진행 중 TNR" count={openCases.length} href="/tnr" icon="paw" />
            {openCases.length === 0 ? (
              <EmptyState
                icon="paw"
                title="진행 중인 TNR 건이 없습니다"
                description="새 현장을 등록하면 설치 일정이 자동으로 잡힙니다."
              >
                <Link href="/tnr/new" className="btn btn-primary btn-sm">
                  <Icon name="plus" className="h-4 w-4" />
                  TNR 건 등록
                </Link>
              </EmptyState>
            ) : (
              <ul>
                {openCases.slice(0, 5).map((c) => {
                  const assignee = c.assignee_id ? profileMap.get(c.assignee_id) : undefined
                  return (
                    <li key={c.id} className="border-b border-slate-100 last:border-0">
                      <Link href={`/tnr/${c.id}`} className="flex items-center justify-between gap-2 px-4 py-3 transition hover:bg-slate-50 sm:px-5">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900">
                            {c.site_name}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {c.case_no}
                            {assignee ? ` · ${assignee.name}` : ''}
                          </p>
                        </div>
                        <CaseStatusBadge status={c.status} />
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
            {openCases.length > 5 && (
              <div className="border-t border-slate-100 px-4 py-2.5 text-center sm:px-5">
                <Link href="/tnr" className="text-xs font-semibold text-emerald-700 hover:underline">
                  진행 중 {openCases.length}건 모두 보기 →
                </Link>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
