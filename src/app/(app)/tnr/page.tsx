import Link from 'next/link'
import { requireProfile } from '@/lib/auth'
import { fetchLookups } from '@/lib/queries'
import { createClient } from '@/lib/supabase/server'
import {
  CASE_TABS,
  isOpenCase,
} from '@/lib/constants'
import {
  fmtDate,
  fmtDateFull,
  fmtDateTime,
  isValidDateKey,
  kstDateKey,
  kstDayRange,
} from '@/lib/format'
import type { TnrCase } from '@/lib/types'
import { Icon } from '@/components/Icons'
import { Avatar, CaseStatusBadge, EmptyState, PageHeader } from '@/components/ui'

export const metadata = { title: 'TNR 관리' }

type SP = Record<string, string | string[] | undefined>

function pick(v: string | string[] | undefined): string {
  return typeof v === 'string' ? v : ''
}

export default async function TnrListPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams
  const supabase = await createClient()

  const tabParam = pick(sp.tab)
  const tab = CASE_TABS.find((t) => t.key === tabParam) ?? CASE_TABS[0]
  const q = pick(sp.q).trim()
  const assignee = pick(sp.assignee)
  const from = isValidDateKey(pick(sp.from)) ? pick(sp.from) : ''
  const to = isValidDateKey(pick(sp.to)) ? pick(sp.to) : ''

  // 프로필(캐시 공유)·lookups·TNR 목록을 한 번에 병렬 조회
  const [, lookups, { data, error }] = await Promise.all([
    requireProfile(),
    fetchLookups(),
    supabase
      .from('tnr_cases')
      .select('*')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(500),
  ])
  const allCases = (data ?? []) as TnrCase[]

  const profileMap = new Map(lookups.profiles.map((p) => [p.id, p]))
  const trapMap = new Map(lookups.traps.map((t) => [t.id, t]))

  // ---------- 검색·필터 적용 (탭 제외) ----------
  const qLower = q.toLowerCase()
  const filtered = allCases.filter((c) => {
    if (qLower) {
      const hay = `${c.case_no} ${c.site_name} ${c.address ?? ''} ${c.reporter_name ?? ''} ${c.reporter_phone ?? ''}`.toLowerCase()
      if (!hay.includes(qLower)) return false
    }
    if (assignee && c.assignee_id !== assignee) return false
    if (from && c.created_at < kstDayRange(from).start) return false
    if (to && c.created_at >= kstDayRange(to).end) return false
    return true
  })

  const counts = new Map<string, number>()
  for (const t of CASE_TABS) {
    counts.set(
      t.key,
      t.statuses ? filtered.filter((c) => t.statuses!.includes(c.status)).length : filtered.length,
    )
  }

  const cases = tab.statuses ? filtered.filter((c) => tab.statuses!.includes(c.status)) : filtered
  const hasFilter = Boolean(q || assignee || from || to)

  function hrefWith(overrides: Record<string, string | undefined>): string {
    const params = new URLSearchParams()
    const merged: Record<string, string | undefined> = {
      tab: tab.key === '전체' ? undefined : tab.key,
      q,
      assignee,
      from,
      to,
      ...overrides,
    }
    for (const [k, v] of Object.entries(merged)) {
      if (v) params.set(k, v)
    }
    const qs = params.toString()
    return qs ? `/tnr?${qs}` : '/tnr'
  }

  return (
    <div>
      <PageHeader title="TNR 관리" subtitle="현장별 TNR 건을 단계별로 관리합니다. 한 건은 고양이 한 마리 기준입니다.">
        <Link href="/tnr/new" className="btn btn-primary">
          <Icon name="plus" className="h-4 w-4" />
          새 TNR 건
        </Link>
      </PageHeader>

      {/* ---------- 상태 탭 ---------- */}
      <div className="no-scrollbar -mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {CASE_TABS.map((t) => {
          const active = t.key === tab.key
          return (
            <Link
              key={t.key}
              href={hrefWith({ tab: t.key === '전체' ? undefined : t.key })}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-sm font-bold transition ${
                active
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {counts.get(t.key) ?? 0}
              </span>
            </Link>
          )
        })}
      </div>

      {/* ---------- 검색·필터 ---------- */}
      <form method="get" action="/tnr" className="card mb-4 p-3 sm:p-4">
        {tab.key !== '전체' && <input type="hidden" name="tab" value={tab.key} />}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5 sm:items-end">
          <label className="col-span-2 block">
            <span className="mb-1 block text-[11px] font-bold text-slate-500">검색</span>
            <input
              className="input !min-h-[44px] !py-2 text-sm"
              type="search"
              name="q"
              defaultValue={q}
              placeholder="현장명, 주소, 관리번호, 신고자"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-slate-500">담당자</span>
            <select className="input !min-h-[44px] !py-2 text-sm" name="assignee" defaultValue={assignee}>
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
            <span className="mb-1 block text-[11px] font-bold text-slate-500">등록 시작일</span>
            <input className="input !min-h-[44px] !py-2 text-sm" type="date" name="from" defaultValue={from} />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-slate-500">등록 종료일</span>
            <input className="input !min-h-[44px] !py-2 text-sm" type="date" name="to" defaultValue={to} />
          </label>
        </div>
        <div className="mt-2.5 flex items-center justify-between gap-2">
          <p className="text-xs text-slate-500">
            {hasFilter ? (
              <>
                검색 결과 <b className="font-bold text-slate-800">{filtered.length}</b>건
              </>
            ) : (
              <>
                전체 <b className="font-bold text-slate-800">{allCases.length}</b>건
              </>
            )}
          </p>
          <div className="flex items-center gap-1.5">
            {hasFilter && (
              <Link href={tab.key === '전체' ? '/tnr' : `/tnr?tab=${encodeURIComponent(tab.key)}`} className="btn btn-ghost btn-sm">
                초기화
              </Link>
            )}
            <button type="submit" className="btn btn-secondary btn-sm">
              <Icon name="search" className="h-4 w-4" />
              검색
            </button>
          </div>
        </div>
      </form>

      {error && (
        <p className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
          목록을 불러오지 못했습니다: {error.message}
        </p>
      )}

      {cases.length === 0 ? (
        <div className="card">
          {hasFilter ? (
            <EmptyState
              icon="search"
              title="조건에 맞는 TNR 건이 없습니다"
              description="검색어나 필터를 바꿔 다시 시도해 보세요."
            >
              <Link href="/tnr" className="btn btn-secondary btn-sm">
                필터 초기화
              </Link>
            </EmptyState>
          ) : (
            <EmptyState
              icon="paw"
              title="아직 등록된 TNR 건이 없습니다"
              description="현장 정보를 등록하면 설치 일정과 미포획 철수 기한이 자동으로 잡힙니다."
            >
              <Link href="/tnr/new" className="btn btn-primary btn-sm">
                <Icon name="plus" className="h-4 w-4" />
                첫 TNR 건 등록
              </Link>
            </EmptyState>
          )}
        </div>
      ) : (
        <>
          {/* ---------- 모바일 카드 ---------- */}
          <ul className="space-y-2.5 md:hidden">
            {cases.map((c) => {
              const assigneeP = c.assignee_id ? profileMap.get(c.assignee_id) : undefined
              const trap = c.trap_id ? trapMap.get(c.trap_id) : undefined
              const open = isOpenCase(c.status)
              return (
                <li key={c.id}>
                  <Link
                    href={`/tnr/${c.id}`}
                    className="card block p-4 transition active:bg-slate-50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] font-bold text-slate-400">{c.case_no}</p>
                        <p className="mt-0.5 text-[15px] font-extrabold leading-snug text-slate-900">{c.site_name}</p>
                      </div>
                      <CaseStatusBadge status={c.status} />
                    </div>
                    {c.address && (
                      <p className="mt-1 flex items-start gap-1 text-xs text-slate-500">
                        <Icon name="mapPin" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span className="line-clamp-1">{c.address}</span>
                      </p>
                    )}
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
                      {assigneeP && (
                        <span className="inline-flex items-center gap-1">
                          <Avatar name={assigneeP.name} className="h-4 w-4 text-[9px]" />
                          {assigneeP.name}
                        </span>
                      )}
                      {trap && (
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                          <Icon name="inbox" className="h-3.5 w-3.5" />
                          {trap.code}
                        </span>
                      )}
                      {open && c.planned_install_at && c.status === '설치 예정' && (
                        <span className="font-semibold text-slate-600">설치 {fmtDateTime(c.planned_install_at)}</span>
                      )}
                      <span className="ml-auto text-slate-400">등록 {fmtDate(c.created_at)}</span>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>

          {/* ---------- 데스크톱 테이블 ---------- */}
          <div className="card hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-xs text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 font-bold">관리번호</th>
                    <th className="px-4 py-2.5 font-bold">현장</th>
                    <th className="px-4 py-2.5 font-bold">상태</th>
                    <th className="px-4 py-2.5 font-bold">담당자</th>
                    <th className="px-4 py-2.5 font-bold">포획틀</th>
                    <th className="px-4 py-2.5 font-bold">주요 일정</th>
                    <th className="px-4 py-2.5 font-bold">등록일</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cases.map((c) => {
                    const assigneeP = c.assignee_id ? profileMap.get(c.assignee_id) : undefined
                    const trap = c.trap_id ? trapMap.get(c.trap_id) : undefined
                    let schedule = ''
                    if (c.status === '설치 예정' && c.planned_install_at) schedule = `설치 예정 ${fmtDateTime(c.planned_install_at)}`
                    else if (c.release_planned_at && c.status === '방사 대기') schedule = `방사 예정 ${fmtDateTime(c.release_planned_at)}`
                    else if (c.released_at) schedule = `방사 ${fmtDateTime(c.released_at)}`
                    else if (c.surgery_at) schedule = `수술 ${fmtDateTime(c.surgery_at)}`
                    else if (c.delivered_at) schedule = `입원 ${fmtDateTime(c.delivered_at)}`
                    else if (c.caught_at) schedule = `포획 ${fmtDateTime(c.caught_at)}`
                    else if (c.installed_at) schedule = `설치 ${fmtDateTime(c.installed_at)}`
                    return (
                      <tr key={c.id} className="transition hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-bold text-slate-500">
                          <Link href={`/tnr/${c.id}`} className="hover:text-emerald-700">
                            {c.case_no}
                          </Link>
                        </td>
                        <td className="max-w-[260px] px-4 py-3">
                          <Link href={`/tnr/${c.id}`} className="block">
                            <span className="block truncate font-bold text-slate-900">{c.site_name}</span>
                            {c.address && <span className="mt-0.5 block truncate text-xs text-slate-500">{c.address}</span>}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <CaseStatusBadge status={c.status} />
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">{assigneeP?.name ?? '-'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">{trap ? trap.code : '-'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">{schedule || '-'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                          {fmtDateFull(kstDateKey(c.created_at))}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
