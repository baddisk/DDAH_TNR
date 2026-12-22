import Link from 'next/link'
import { requireProfile } from '@/lib/auth'
import { fetchCaseLites, fetchTraps } from '@/lib/queries'
import { TRAP_STATUSES, type TrapStatus } from '@/lib/types'
import { TRAP_STATUS_DOT } from '@/lib/constants'
import { elapsedText, fmtDateFull, fmtDateTime, kstDateKey } from '@/lib/format'
import { Icon } from '@/components/Icons'
import { Badge, EmptyState, PageHeader, TrapStatusBadge } from '@/components/ui'
import { TrapCreateButton } from '@/components/TrapCreateButton'

export const metadata = { title: '포획틀 관리' }

type SP = Record<string, string | string[] | undefined>

function pick(v: string | string[] | undefined): string {
  return typeof v === 'string' ? v : ''
}

export default async function TrapsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams
  const { profile } = await requireProfile()
  const [allTraps, cases] = await Promise.all([fetchTraps(), fetchCaseLites()])

  const q = pick(sp.q).trim()
  const statusParam = pick(sp.status)
  const status: TrapStatus | '' = (TRAP_STATUSES as readonly string[]).includes(statusParam)
    ? (statusParam as TrapStatus)
    : ''

  const caseMap = new Map(cases.map((c) => [c.id, c]))
  const qLower = q.toLowerCase()

  const counts = new Map<string, number>()
  for (const s of TRAP_STATUSES) counts.set(s, allTraps.filter((t) => t.status === s).length)

  const traps = allTraps.filter((t) => {
    if (status && t.status !== status) return false
    if (qLower) {
      const hay = `${t.code} ${t.alias ?? ''} ${t.spec ?? ''} ${t.current_location ?? ''} ${t.memo ?? ''}`.toLowerCase()
      if (!hay.includes(qLower)) return false
    }
    return true
  })

  const now = new Date()
  const isAdmin = profile.role === 'admin'

  return (
    <div>
      <PageHeader
        title="포획틀 관리"
        subtitle="포획틀 상태와 위치를 한눈에 보고, 회수·세척·이력을 관리합니다."
      >
        {isAdmin ? (
          <TrapCreateButton />
        ) : (
          <span className="hidden text-xs text-slate-400 sm:block">등록·상태 변경은 관리자만 가능합니다</span>
        )}
      </PageHeader>

      {/* ---------- 상태 요약 칩 ---------- */}
      <div className="no-scrollbar -mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <Link
          href={q ? `/traps?q=${encodeURIComponent(q)}` : '/traps'}
          className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-sm font-bold transition ${
            status === '' ? 'bg-emerald-600 text-white shadow-sm' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          전체
          <span className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${status === '' ? 'bg-white/20' : 'bg-slate-100 text-slate-500'}`}>
            {allTraps.length}
          </span>
        </Link>
        {TRAP_STATUSES.map((s) => {
          const active = status === s
          const n = counts.get(s) ?? 0
          return (
            <Link
              key={s}
              href={`/traps?status=${encodeURIComponent(s)}${q ? `&q=${encodeURIComponent(q)}` : ''}`}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-sm font-bold transition ${
                active ? 'bg-emerald-600 text-white shadow-sm' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              } ${n === 0 && !active ? 'opacity-60' : ''}`}
            >
              <span className={`h-2 w-2 rounded-full ${TRAP_STATUS_DOT[s]}`} />
              {s}
              <span className={`rounded-full px-1.5 py-0.5 text-[11px] tabular-nums ${active ? 'bg-white/20' : 'bg-slate-100 text-slate-500'}`}>
                {n}
              </span>
            </Link>
          )
        })}
      </div>

      {/* ---------- 검색 ---------- */}
      <form method="get" action="/traps" className="card mb-4 flex flex-wrap items-center gap-2 p-3 sm:p-4">
        {status && <input type="hidden" name="status" value={status} />}
        <div className="relative min-w-0 flex-1">
          <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="관리번호, 별칭, 위치, 메모 검색"
            aria-label="포획틀 검색"
            className="input !min-h-[44px] !py-2 !pl-9 text-sm"
          />
        </div>
        <button type="submit" className="btn btn-secondary btn-sm !min-h-[44px] px-4">
          검색
        </button>
        {(q || status) && (
          <Link href="/traps" className="btn btn-ghost btn-sm !min-h-[44px]">
            초기화
          </Link>
        )}
      </form>

      {traps.length === 0 ? (
        <div className="card">
          {q || status ? (
            <EmptyState icon="search" title="조건에 맞는 포획틀이 없습니다" description="검색어나 상태 필터를 바꿔 보세요.">
              <Link href="/traps" className="btn btn-secondary btn-sm">
                필터 초기화
              </Link>
            </EmptyState>
          ) : (
            <EmptyState
              icon="inbox"
              title="등록된 포획틀이 없습니다"
              description={isAdmin ? '포획틀을 등록하면 TNR 설치 시 자동으로 배정할 수 있습니다.' : '관리자가 포획틀을 등록하면 이곳에 표시됩니다.'}
            >
              {isAdmin && <TrapCreateButton className="btn btn-primary btn-sm" />}
            </EmptyState>
          )}
        </div>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {traps.map((t) => {
            const c = t.current_case_id ? caseMap.get(t.current_case_id) : undefined
            const inField = t.status === '설치됨' || t.status === '회수·운반 중'
            const stale = inField && now.getTime() - new Date(t.last_changed_at).getTime() >= 24 * 60 * 60 * 1000
            return (
              <li key={t.id}>
                <Link
                  href={`/traps/${t.id}`}
                  className={`card block p-4 transition hover:border-emerald-300 hover:shadow active:bg-slate-50 ${
                    stale ? 'border-rose-200 bg-rose-50/40' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-base font-extrabold tracking-tight text-slate-900">{t.code}</span>
                        {t.alias && <span className="text-sm text-slate-500">{t.alias}</span>}
                      </div>
                      <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                        <Icon name="mapPin" className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{t.current_location || '위치 미입력'}</span>
                      </p>
                    </div>
                    <TrapStatusBadge status={t.status} dot />
                  </div>

                  {stale && (
                    <p className="mt-2 inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2 py-1 text-[11px] font-bold text-rose-700">
                      <Icon name="alert" className="h-3.5 w-3.5" />
                      24시간 이상 상태 변동 없음
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-slate-100 pt-2.5 text-xs">
                    {c ? (
                      <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-slate-700">
                        <Icon name="paw" className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span className="truncate">
                          {c.case_no} · {c.site_name}
                        </span>
                      </span>
                    ) : (
                      <span className="text-slate-400">연결된 TNR 건 없음</span>
                    )}
                    <span className="text-slate-400">
                      {t.last_cleaned_at ? `마지막 세척 ${fmtDateFull(kstDateKey(t.last_cleaned_at))}` : '세척 기록 없음'}
                      {inField ? ` · ${elapsedText(t.last_changed_at, now)}째` : ''}
                    </span>
                  </div>
                  {t.memo && <p className="mt-1.5 line-clamp-1 text-xs text-slate-400">메모: {t.memo}</p>}
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      <p className="mt-4 text-center text-xs text-slate-400">
        마지막 갱신 {fmtDateTime(now)} · 설치·회수·세척은 TNR 건 화면과 포획틀 상세에서 처리합니다.
      </p>
    </div>
  )
}
