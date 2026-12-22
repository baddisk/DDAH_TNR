import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireProfile } from '@/lib/auth'
import { fetchCaseLites, fetchSettings, fetchTraps } from '@/lib/queries'
import { TRAP_STATUS_DOT, isOpenCase } from '@/lib/constants'
import { elapsedText, fmtDateTime, fmtDateTimeFull } from '@/lib/format'
import type { Trap, TrapHistory } from '@/lib/types'
import { Icon } from '@/components/Icons'
import { CaseStatusBadge, EmptyState, PageHeader, TrapStatusBadge } from '@/components/ui'
import { TrapActions, TrapInfoRows } from '@/components/TrapActions'
import { TrapRecoverButton } from '@/components/TrapRecoverButton'
import { TrapLabelPrint } from '@/components/TrapLabelPrint'

export const metadata = { title: '포획틀 상세' }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type AssignmentRow = {
  id: string
  trap_id: string
  case_id: string
  started_at: string
  ended_at: string | null
  end_reason: string | null
}

export default async function TrapDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID_RE.test(id)) notFound()

  const { supabase, profile } = await requireProfile()

  const [traps, cases, settings, historyRes, assignRes, profRes] = await Promise.all([
    fetchTraps(),
    fetchCaseLites(),
    fetchSettings(),
    supabase
      .from('trap_history')
      .select('*')
      .eq('trap_id', id)
      .order('created_at', { ascending: false })
      .limit(100),
    supabase
      .from('trap_assignments')
      .select('*')
      .eq('trap_id', id)
      .order('started_at', { ascending: false })
      .limit(50),
    supabase.from('profiles').select('id, name'),
  ])

  const trap: Trap | null = traps.find((t) => t.id === id) ?? null
  if (!trap) notFound()

  const nameMap = new Map(((profRes.data ?? []) as { id: string; name: string }[]).map((p) => [p.id, p.name]))

  const caseMap = new Map(cases.map((c) => [c.id, c]))
  const linkedCase = trap.current_case_id ? caseMap.get(trap.current_case_id) : undefined
  const history = (historyRes.data ?? []) as TrapHistory[]
  const assignments = (assignRes.data ?? []) as AssignmentRow[]
  const now = new Date()
  const isAdmin = profile.role === 'admin'
  const inField = trap.status === '설치됨' || trap.status === '회수·운반 중'
  const stale = inField && now.getTime() - new Date(trap.last_changed_at).getTime() >= 24 * 60 * 60 * 1000
  const canRecover = ['병원 보관', '설치됨', '회수·운반 중'].includes(trap.status)
  const relatedCaseOpen = linkedCase ? isOpenCase(linkedCase.status) : false

  return (
    <div className="mx-auto max-w-4xl">
      <div className="no-print mb-3">
        <Link href="/traps" className="btn btn-ghost btn-sm -ml-2">
          <Icon name="chevronLeft" className="h-4 w-4" />
          포획틀 목록
        </Link>
      </div>

      <PageHeader title={`${trap.code}${trap.alias ? ` · ${trap.alias}` : ''}`} subtitle="포획틀 상태·위치·이력을 관리합니다.">
        <TrapLabelPrint code={trap.code} alias={trap.alias} spec={trap.spec} orgName={settings.org_name} />
      </PageHeader>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="min-w-0 space-y-5 lg:col-span-2">
          {/* ---------- 현재 상태 ---------- */}
          <section className={`card overflow-hidden ${stale ? 'border-rose-200' : ''}`}>
            <div className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <TrapStatusBadge status={trap.status} dot />
                {linkedCase && <CaseStatusBadge status={linkedCase.status} />}
                {stale && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-bold text-rose-700 ring-1 ring-inset ring-rose-200">
                    <Icon name="alert" className="h-3.5 w-3.5" />
                    24시간 이상 변동 없음
                  </span>
                )}
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 px-3.5 py-3">
                  <p className="text-[11px] font-bold text-slate-500">현재 위치</p>
                  <p className="mt-0.5 flex items-start gap-1.5 text-sm font-semibold text-slate-900">
                    <Icon name="mapPin" className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    {trap.current_location || '위치 미입력'}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 px-3.5 py-3">
                  <p className="text-[11px] font-bold text-slate-500">상태 변경 후 경과</p>
                  <p className={`mt-0.5 text-sm font-semibold ${stale ? 'text-rose-700' : 'text-slate-900'}`}>
                    {elapsedText(trap.last_changed_at, now)}
                    <span className="ml-1 text-xs font-normal text-slate-500">({fmtDateTime(trap.last_changed_at)})</span>
                  </p>
                </div>
              </div>

              {linkedCase ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3.5 py-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-emerald-800">연결된 TNR 건</p>
                    <p className="mt-0.5 truncate text-sm font-bold text-slate-900">
                      {linkedCase.case_no} · {linkedCase.site_name}
                    </p>
                    {!relatedCaseOpen && (
                      <p className="mt-0.5 text-xs text-slate-500">이미 종결된 TNR 건입니다. 포획틀만 회수하면 됩니다.</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {canRecover && <TrapRecoverButton trapId={trap.id} label="회수 처리" className="btn btn-secondary btn-sm" />}
                    <Link href={`/tnr/${linkedCase.id}`} className="btn btn-primary btn-sm">
                      TNR 건 보기
                      <Icon name="arrowRight" className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              ) : (
                <p className="mt-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-2.5 text-xs leading-relaxed text-slate-500">
                  현재 연결된 TNR 건이 없습니다. TNR 건에서 ‘포획틀 설치 완료’를 기록하면 사용 가능한 포획틀이 자동으로
                  배정됩니다.
                </p>
              )}
            </div>

            {/* 상세 정보 */}
            <div className="divide-y divide-slate-100 border-t border-slate-100 px-4 sm:px-5">
              <div className="flex items-start justify-between gap-4 py-2.5">
                <span className="shrink-0 text-sm text-slate-500">마지막 세척</span>
                <span className="text-right text-sm font-medium text-slate-900">
                  {trap.last_cleaned_at ? fmtDateTimeFull(trap.last_cleaned_at) : <span className="text-slate-400">세척 기록 없음</span>}
                </span>
              </div>
              <div className="flex items-start justify-between gap-4 py-2.5">
                <span className="shrink-0 text-sm text-slate-500">마지막 점검</span>
                <span className="text-right text-sm font-medium text-slate-900">
                  {trap.last_checked_at ? fmtDateTimeFull(trap.last_checked_at) : <span className="text-slate-400">점검 기록 없음</span>}
                </span>
              </div>
              <TrapInfoRows trap={trap} />
              <div className="flex items-start justify-between gap-4 py-2.5">
                <span className="shrink-0 text-sm text-slate-500">등록</span>
                <span className="text-right text-sm font-medium text-slate-900">{fmtDateTimeFull(trap.created_at)}</span>
              </div>
            </div>
          </section>

          {/* ---------- 상태 이력 ---------- */}
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
                <Icon name="clock" className="h-[18px] w-[18px] text-emerald-600" />
                상태 변경 이력
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">{history.length}</span>
              </h2>
            </div>
            {history.length === 0 ? (
              <EmptyState icon="clock" title="아직 상태 변경 이력이 없습니다" />
            ) : (
              <ul>
                {history.map((h) => {
                  const c = h.case_id ? caseMap.get(h.case_id) : undefined
                  return (
                    <li key={h.id} className="border-b border-slate-100 px-4 py-3 last:border-0 sm:px-5">
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                        <div className="flex flex-wrap items-center gap-1.5 text-sm">
                          {h.from_status ? (
                            <>
                              <span className="inline-flex items-center gap-1.5 text-slate-500">
                                <span className={`h-1.5 w-1.5 rounded-full ${TRAP_STATUS_DOT[h.from_status] ?? 'bg-slate-300'}`} />
                                {h.from_status}
                              </span>
                              <Icon name="arrowRight" className="h-3.5 w-3.5 text-slate-400" />
                            </>
                          ) : (
                            <span className="text-xs font-semibold text-slate-400">신규 등록 →</span>
                          )}
                          <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                            <span className={`h-1.5 w-1.5 rounded-full ${TRAP_STATUS_DOT[h.to_status] ?? 'bg-slate-300'}`} />
                            {h.to_status}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500">{fmtDateTime(h.created_at)}</span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {h.actor_id ? nameMap.get(h.actor_id) ?? '알 수 없음' : '시스템'}
                        {h.location ? ` · ${h.location}` : ''}
                        {c ? (
                          <>
                            {' · '}
                            <Link href={`/tnr/${c.id}`} className="font-semibold text-emerald-700 hover:underline">
                              {c.case_no} {c.site_name}
                            </Link>
                          </>
                        ) : h.case_id ? (
                          ' · 연결된 TNR 건'
                        ) : (
                          ''
                        )}
                      </p>
                      {h.memo && <p className="mt-1 text-xs leading-relaxed text-slate-600">메모: {h.memo}</p>}
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {/* ---------- 배정 기간 ---------- */}
          {assignments.length > 0 && (
            <section className="card overflow-hidden">
              <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5">
                <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
                  <Icon name="paw" className="h-[18px] w-[18px] text-emerald-600" />
                  TNR 배정 기록
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">{assignments.length}</span>
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  한 포획틀은 한 번에 하나의 TNR 건에만 배정됩니다. (중복 배정은 데이터베이스에서 차단)
                </p>
              </div>
              <ul>
                {assignments.map((a) => {
                  const c = caseMap.get(a.case_id)
                  const days = a.ended_at
                    ? elapsedText(a.started_at, a.ended_at)
                    : elapsedText(a.started_at, now)
                  return (
                    <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-100 px-4 py-3 last:border-0 sm:px-5">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900">
                          {c ? (
                            <Link href={`/tnr/${c.id}`} className="hover:text-emerald-700">
                              {c.case_no} · {c.site_name}
                            </Link>
                          ) : (
                            '삭제된 TNR 건'
                          )}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {fmtDateTime(a.started_at)} ~ {a.ended_at ? fmtDateTime(a.ended_at) : '현재'}
                          {a.end_reason ? ` · ${a.end_reason}` : ''}
                        </p>
                      </div>
                      <span
                        className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                          a.ended_at ? 'bg-slate-100 text-slate-600' : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {a.ended_at ? `사용 ${days}` : `사용 중 · ${days}`}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
        </div>

        {/* ---------- 오른쪽: 처리 ---------- */}
        <div className="min-w-0">
          <TrapActions trap={trap} isAdmin={isAdmin} />
        </div>
      </div>
    </div>
  )
}
