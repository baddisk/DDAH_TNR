import Link from 'next/link'
import { requireProfile } from '@/lib/auth'
import { fetchTraps } from '@/lib/queries'
import { TRAP_STATUS_DOT } from '@/lib/constants'
import {
  addMonthsKey,
  avgDays,
  currentMonthKey,
  isValidMonthKey,
  monthRange,
} from '@/lib/format'
import {
  CASE_STATUSES,
  CATEGORIES,
  CHANNELS,
  LOG_STATUSES,
  TRAP_STATUSES,
  type CaseStatus,
  type ContactLog,
  type TnrCase,
} from '@/lib/types'
import { Icon } from '@/components/Icons'
import { EmptyState, PageHeader } from '@/components/ui'

export const metadata = { title: '통계·내보내기' }

type SP = Record<string, string | string[] | undefined>

function pick(v: string | string[] | undefined): string {
  return typeof v === 'string' ? v : ''
}

type BarRow = { label: string; value: number; barClass?: string; dotClass?: string }

function BarList({ title, rows, unit = '건' }: { title: string; rows: BarRow[]; unit?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value))
  const total = rows.reduce((a, r) => a + r.value, 0)
  return (
    <section className="card p-4 sm:p-5">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-[15px] font-bold text-slate-900">{title}</h2>
        <span className="text-xs text-slate-500">
          합계 <b className="font-bold text-slate-700">{total}</b>
          {unit}
        </span>
      </div>
      <ul className="space-y-2.5">
        {rows.map((r) => {
          const pct = r.value > 0 ? Math.max(4, Math.round((r.value / max) * 100)) : 0
          return (
            <li key={r.label}>
              <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-slate-700">
                  {r.dotClass && <span className={`h-2 w-2 shrink-0 rounded-full ${r.dotClass}`} />}
                  <span className="truncate">{r.label}</span>
                </span>
                <span className="shrink-0 tabular-nums text-slate-500">
                  <b className="font-bold text-slate-800">{r.value}</b>
                  {unit}
                  {total > 0 && <span className="ml-1 text-slate-400">({Math.round((r.value / total) * 100)}%)</span>}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all ${r.barClass ?? 'bg-emerald-500'}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export default async function StatsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams
  const { supabase } = await requireProfile()

  const monthParam = pick(sp.month)
  const monthKey = isValidMonthKey(monthParam) ? monthParam : currentMonthKey()
  const range = monthRange(monthKey)
  const thisMonth = currentMonthKey()

  const [logsRes, createdRes, caughtRes, releasedRes, traps] = await Promise.all([
    supabase
      .from('contact_logs')
      .select('id, channel, category, status, follow_up_done, case_id, occurred_at')
      .is('deleted_at', null)
      .gte('occurred_at', range.start)
      .lt('occurred_at', range.end)
      .limit(5000),
    supabase
      .from('tnr_cases')
      .select('*')
      .is('deleted_at', null)
      .gte('created_at', range.start)
      .lt('created_at', range.end)
      .limit(2000),
    supabase
      .from('tnr_cases')
      .select('installed_at, caught_at')
      .is('deleted_at', null)
      .not('caught_at', 'is', null)
      .gte('caught_at', range.start)
      .lt('caught_at', range.end)
      .limit(2000),
    supabase
      .from('tnr_cases')
      .select('installed_at, released_at')
      .is('deleted_at', null)
      .not('released_at', 'is', null)
      .gte('released_at', range.start)
      .lt('released_at', range.end)
      .limit(2000),
    fetchTraps(),
  ])

  const logs = (logsRes.data ?? []) as Pick<
    ContactLog,
    'id' | 'channel' | 'category' | 'status' | 'follow_up_done' | 'case_id' | 'occurred_at'
  >[]
  const created = (createdRes.data ?? []) as TnrCase[]
  const caughtCases = (caughtRes.data ?? []) as { installed_at: string | null; caught_at: string | null }[]
  const releasedCases = (releasedRes.data ?? []) as { installed_at: string | null; released_at: string | null }[]

  // ---------- 연락 일지 ----------
  const logsTotal = logs.length
  const unresolved = logs.filter((l) => l.status === '미처리').length
  const linked = logs.filter((l) => l.case_id).length
  const channelRows: BarRow[] = CHANNELS.map((ch, i) => ({
    label: ch,
    value: logs.filter((l) => l.channel === ch).length,
    barClass: ['bg-blue-500', 'bg-sky-500', 'bg-amber-400', 'bg-violet-500', 'bg-slate-400'][i] ?? 'bg-emerald-500',
  }))
  const categoryRows: BarRow[] = CATEGORIES.map((cat) => ({
    label: cat,
    value: logs.filter((l) => l.category === cat).length,
    barClass: 'bg-emerald-500',
  }))
  const logStatusRows: BarRow[] = LOG_STATUSES.map((s) => ({
    label: s,
    value: logs.filter((l) => l.status === s).length,
    barClass: s === '미처리' ? 'bg-rose-500' : s === '처리중' ? 'bg-amber-400' : 'bg-emerald-500',
  }))

  // ---------- TNR 건 ----------
  const createdTotal = created.length
  const createdByStatus = new Map<string, number>()
  for (const s of CASE_STATUSES) createdByStatus.set(s, 0)
  for (const c of created) createdByStatus.set(c.status, (createdByStatus.get(c.status) ?? 0) + 1)

  const baseCases = created.filter((c) => c.status !== '취소')
  const caughtCount = baseCases.filter((c) => !!c.caught_at).length
  const successRate = baseCases.length > 0 ? Math.round((caughtCount / baseCases.length) * 100) : null

  const releasedCreated = created.filter((c) => c.status === '방사 완료').length
  const installedCreated = created.filter((c) => !!c.installed_at).length
  const noCatchClosed = created.filter((c) => c.status === '미포획 종결').length
  const cancelled = created.filter((c) => c.status === '취소').length

  const avgInstallToCatch = avgDays(
    caughtCases
      .filter((c) => c.installed_at && c.caught_at)
      .map((c) => ({ from: c.installed_at as string, to: c.caught_at as string })),
  )
  const avgInstallToRelease = avgDays(
    releasedCases
      .filter((c) => c.installed_at && c.released_at)
      .map((c) => ({ from: c.installed_at as string, to: c.released_at as string })),
  )

  const caseStatusRows: BarRow[] = CASE_STATUSES.map((s) => ({
    label: s,
    value: createdByStatus.get(s) ?? 0,
    dotClass: TRAP_STATUS_DOT_SAFE[s],
  }))

  // ---------- 포획틀 ----------
  const trapCounts = new Map<string, number>()
  for (const s of TRAP_STATUSES) trapCounts.set(s, 0)
  for (const t of traps) trapCounts.set(t.status, (trapCounts.get(t.status) ?? 0) + 1)
  const usableTraps = traps.filter((t) => t.status !== '분실' && t.status !== '폐기').length
  const activeTraps =
    (trapCounts.get('설치됨') ?? 0) + (trapCounts.get('회수·운반 중') ?? 0) + (trapCounts.get('병원 보관') ?? 0)
  const utilization = usableTraps > 0 ? Math.round((activeTraps / usableTraps) * 100) : null
  const trapRows: BarRow[] = TRAP_STATUSES.map((s) => ({
    label: s,
    value: trapCounts.get(s) ?? 0,
    dotClass: TRAP_STATUS_DOT[s],
    barClass: TRAP_BAR[s],
  }))

  const prevMonth = addMonthsKey(monthKey, -1)
  const nextMonth = addMonthsKey(monthKey, 1)

  return (
    <div className="space-y-5">
      <PageHeader title="통계·내보내기" subtitle="월별 업무 현황을 간단히 살펴보고, CSV(Excel 호환)로 내려받아 정리할 수 있습니다.">
        <a href={`/api/export?type=summary&month=${monthKey}`} className="btn btn-primary">
          <Icon name="download" className="h-4 w-4" />
          이번 달 요약 CSV
        </a>
      </PageHeader>

      {/* ---------- 월 선택 ---------- */}
      <div className="card flex flex-wrap items-center justify-between gap-3 p-3 sm:p-4">
        <div className="flex items-center gap-1.5">
          <Link
            href={`/stats?month=${prevMonth}`}
            className="btn btn-secondary btn-sm !min-h-[44px] !px-3"
            aria-label="이전 달"
          >
            <Icon name="chevronLeft" className="h-4 w-4" />
            <span className="hidden sm:inline">{prevMonth.replace('-', '. ')}</span>
          </Link>
          <div className="min-w-[128px] text-center">
            <p className="text-base font-extrabold tracking-tight text-slate-900">{range.label}</p>
            <p className="text-[11px] text-slate-500">
              {Number(monthKey.slice(5))}월 1일 ~ {range.days}일
            </p>
          </div>
          {nextMonth <= thisMonth ? (
            <Link
              href={`/stats?month=${nextMonth}`}
              className="btn btn-secondary btn-sm !min-h-[44px] !px-3"
              aria-label="다음 달"
            >
              <span className="hidden sm:inline">{nextMonth.replace('-', '. ')}</span>
              <Icon name="chevronRight" className="h-4 w-4" />
            </Link>
          ) : (
            <span className="btn btn-secondary btn-sm !min-h-[44px] !px-3 pointer-events-none opacity-40" aria-hidden="true">
              <Icon name="chevronRight" className="h-4 w-4" />
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <form method="get" action="/stats" className="flex items-center gap-1.5">
            <label htmlFor="stats-month" className="sr-only">
              월 선택
            </label>
            <input id="stats-month" type="month" name="month" defaultValue={monthKey} max={thisMonth} className="input !min-h-[44px] !w-auto !py-2 text-sm" />
            <button type="submit" className="btn btn-secondary btn-sm !min-h-[44px]">
              이동
            </button>
          </form>
          {monthKey !== thisMonth && (
            <Link href="/stats" className="btn btn-ghost btn-sm !min-h-[44px]">
              이번 달
            </Link>
          )}
        </div>
      </div>

      {/* ---------- 핵심 지표 ---------- */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs font-bold text-slate-500">이번 달 연락 일지</p>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900">{logsTotal}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            미처리 {unresolved}건 · TNR 연결 {linked}건
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-bold text-slate-500">신규 TNR 건</p>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900">{createdTotal}</p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            방사 완료 {releasedCreated} · 미포획 {noCatchClosed} · 취소 {cancelled}
          </p>
        </div>
        <div className={`card p-4 ${successRate != null && successRate >= 50 ? 'border-emerald-200' : ''}`}>
          <p className="text-xs font-bold text-slate-500">포획 성공률</p>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-emerald-700">
            {successRate != null ? `${successRate}%` : '-'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            취소 제외 {baseCases.length}건 중 포획 {caughtCount}건
          </p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-bold text-slate-500">포획틀 가동률</p>
          <p className="mt-1.5 text-2xl font-extrabold tabular-nums text-slate-900">
            {utilization != null ? `${utilization}%` : '-'}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            가용 {usableTraps}대 중 현장·병원 {activeTraps}대
          </p>
        </div>
      </div>

      {/* ---------- 소요일 ---------- */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Icon name="clock" className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-500">평균 설치→포획</p>
            <p className="text-lg font-extrabold text-slate-900">
              {avgInstallToCatch != null ? `${avgInstallToCatch}일` : <span className="text-slate-300">기록 없음</span>}
            </p>
            <p className="text-[11px] text-slate-400">이번 달 포획 {caughtCases.length}건 기준</p>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <Icon name="check" className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-500">평균 설치→방사</p>
            <p className="text-lg font-extrabold text-slate-900">
              {avgInstallToRelease != null ? `${avgInstallToRelease}일` : <span className="text-slate-300">기록 없음</span>}
            </p>
            <p className="text-[11px] text-slate-400">이번 달 방사 {releasedCases.length}건 기준</p>
          </div>
        </div>
        <div className="card flex items-center gap-3 p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
            <Icon name="inbox" className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-500">이번 달 투입 포획틀</p>
            <p className="text-lg font-extrabold text-slate-900">
              {installedCreated}
              <span className="ml-0.5 text-xs font-semibold text-slate-500">건 설치</span>
            </p>
            <p className="text-[11px] text-slate-400">신규 TNR 건 중 설치 완료 기준</p>
          </div>
        </div>
      </div>

      {/* ---------- 차트(간단 막대) ---------- */}
      <div className="grid gap-4 lg:grid-cols-2">
        <BarList title="연락 채널별" rows={channelRows} />
        <BarList title="연락 분류별" rows={categoryRows} />
        <BarList title="신규 TNR 건 상태별" rows={caseStatusRows} />
        <BarList title="연락 처리 상태" rows={logStatusRows} />
        <BarList title="포획틀 상태" rows={trapRows} unit="대" />
        <section className="card p-4 sm:p-5">
          <h2 className="mb-3 text-[15px] font-bold text-slate-900">CSV 내보내기</h2>
          <p className="mb-3 text-xs leading-relaxed text-slate-500">
            모든 CSV 는 UTF-8(BOM 포함)이라 Excel 에서 바로 열어도 한글이 깨지지 않습니다. 일지·TNR 목록은 선택한 달
            기준, 포획틀은 전체 기준입니다.
          </p>
          <div className="grid gap-2">
            <a href={`/api/export?type=logs&month=${monthKey}`} className="btn btn-secondary w-full justify-between">
              <span className="inline-flex items-center gap-2">
                <Icon name="phone" className="h-4 w-4" />
                {range.label} 연락 일지
              </span>
              <Icon name="download" className="h-4 w-4" />
            </a>
            <a href={`/api/export?type=tnr&month=${monthKey}`} className="btn btn-secondary w-full justify-between">
              <span className="inline-flex items-center gap-2">
                <Icon name="paw" className="h-4 w-4" />
                {range.label} TNR 건
              </span>
              <Icon name="download" className="h-4 w-4" />
            </a>
            <a href="/api/export?type=traps" className="btn btn-secondary w-full justify-between">
              <span className="inline-flex items-center gap-2">
                <Icon name="inbox" className="h-4 w-4" />
                포획틀 전체 현황
              </span>
              <Icon name="download" className="h-4 w-4" />
            </a>
            <a href={`/api/export?type=summary&month=${monthKey}`} className="btn btn-secondary w-full justify-between">
              <span className="inline-flex items-center gap-2">
                <Icon name="chart" className="h-4 w-4" />
                {range.label} 월간 요약
              </span>
              <Icon name="download" className="h-4 w-4" />
            </a>
          </div>
        </section>
      </div>

      {(logsTotal === 0 && createdTotal === 0) && (
        <div className="card">
          <EmptyState
            icon="chart"
            title={`${range.label}에는 아직 기록이 없습니다`}
            description="다른 달을 선택하거나, 일지와 TNR 건을 기록하면 여기에 통계가 쌓입니다."
          />
        </div>
      )}
    </div>
  )
}

/** TNR 상태 배지 색과 맞춘 막대 점 색 */
const TRAP_STATUS_DOT_SAFE: Record<CaseStatus, string> = {
  '설치 예정': 'bg-slate-400',
  '포획 대기': 'bg-blue-500',
  '이송 대기': 'bg-amber-500',
  '병원': 'bg-violet-500',
  '방사 대기': 'bg-pink-500',
  '방사 완료': 'bg-emerald-500',
  '미포획 종결': 'bg-stone-400',
  '취소': 'bg-rose-400',
}

const TRAP_BAR: Record<string, string> = {
  '사용 가능': 'bg-emerald-500',
  '설치됨': 'bg-blue-500',
  '회수·운반 중': 'bg-amber-500',
  '병원 보관': 'bg-violet-500',
  '세척 중': 'bg-cyan-500',
  '수리 필요': 'bg-orange-500',
  '분실': 'bg-rose-500',
  '폐기': 'bg-slate-400',
}
