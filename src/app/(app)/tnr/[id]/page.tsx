import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireProfile } from '@/lib/auth'
import {
  enrichEvents,
  fetchAllHospitals,
  fetchLookups,
  fetchSettings,
  fetchTraps,
} from '@/lib/queries'
import {
  CASE_STEPS,
  caseStepIndex,
  isOpenCase,
} from '@/lib/constants'
import {
  elapsedText,
  fmtDateTime,
  fmtDateTimeFull,
  formatPhone,
  maskPhone,
} from '@/lib/format'
import type { AppEvent, ContactLog, TnrCase, Trap } from '@/lib/types'
import { Icon } from '@/components/Icons'
import {
  Avatar,
  Badge,
  CaseStatusBadge,
  EmptyState,
  InfoRow,
  LogStatusBadge,
  TrapStatusBadge,
} from '@/components/ui'
import { EventTypeIcon } from '@/components/EventCard'
import { CaseActionPanel } from '@/components/CaseActionPanel'
import { TrapRecoverButton } from '@/components/TrapRecoverButton'

export const metadata = { title: 'TNR 건' }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const EVENT_STATUS_STYLE: Record<string, string> = {
  예정: 'bg-sky-50 text-sky-700 ring-sky-200',
  완료: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  취소: 'bg-slate-100 text-slate-500 ring-slate-200',
}

export default async function CaseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID_RE.test(id)) notFound()

  const { supabase } = await requireProfile()

  const [caseRes, lookups, settings, traps, hospitals, eventsRes, logsRes] = await Promise.all([
    supabase.from('tnr_cases').select('*').eq('id', id).is('deleted_at', null).maybeSingle(),
    fetchLookups(),
    fetchSettings(),
    fetchTraps(),
    fetchAllHospitals(),
    supabase.from('events').select('*').eq('case_id', id).order('starts_at', { ascending: false }).limit(100),
    supabase
      .from('contact_logs')
      .select('*')
      .eq('case_id', id)
      .is('deleted_at', null)
      .order('occurred_at', { ascending: false })
      .limit(30),
  ])

  const c = caseRes.data as TnrCase | null
  if (!c) notFound()

  const eventsRaw = (eventsRes.data ?? []) as AppEvent[]
  const logs = (logsRes.data ?? []) as ContactLog[]
  const profileMap = new Map(lookups.profiles.map((p) => [p.id, p]))
  const trap: Trap | null = c.trap_id ? traps.find((t) => t.id === c.trap_id) ?? null : null
  const hospital = c.hospital_id ? hospitals.find((h) => h.id === c.hospital_id) ?? null : null
  const assignee = c.assignee_id ? profileMap.get(c.assignee_id) : undefined
  const createdBy = c.created_by ? profileMap.get(c.created_by) : undefined
  const events = enrichEvents(eventsRaw, lookups)
  const activeHospitals = hospitals.filter((h) => !h.deleted_at)
  const now = new Date()

  const open = isOpenCase(c.status) && !c.closed_at
  const stepIdx = caseStepIndex(c.status)
  const canRecover = !!trap && ['병원 보관', '설치됨', '회수·운반 중'].includes(trap.status)

  const closedStyle =
    c.status === '방사 완료'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
      : c.status === '취소'
        ? 'border-rose-200 bg-rose-50 text-rose-900'
        : 'border-stone-200 bg-stone-100 text-stone-800'

  return (
    <div className="mx-auto max-w-5xl">
      {/* ---------- 상단 바 ---------- */}
      <div className="no-print mb-3 flex items-center justify-between gap-2">
        <Link href="/tnr" className="btn btn-ghost btn-sm -ml-2">
          <Icon name="chevronLeft" className="h-4 w-4" />
          TNR 목록
        </Link>
        <div className="flex items-center gap-2">
          <Link href={`/logs/new?case_id=${c.id}`} className="btn btn-secondary btn-sm">
            <Icon name="plus" className="h-4 w-4" />
            일지 추가
          </Link>
          <Link href={`/tnr/${c.id}/edit`} className="btn btn-secondary btn-sm">
            <Icon name="edit" className="h-4 w-4" />
            정보 수정
          </Link>
        </div>
      </div>

      {/* ---------- 히어로 ---------- */}
      <section className="card mb-5 overflow-hidden">
        <div className="p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold tracking-wide text-white">
              {c.case_no}
            </span>
            <CaseStatusBadge status={c.status} size="md" />
            {c.closed_at && c.status !== '방사 완료' && (
              <Badge className="bg-slate-100 text-slate-600 ring-slate-200">
                {fmtDateTime(c.closed_at)} 종결
              </Badge>
            )}
          </div>
          <h1 className="mt-2.5 text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">{c.site_name}</h1>
          {(c.address || trap?.current_location) && (
            <p className="mt-1.5 flex items-start gap-1.5 text-sm text-slate-500">
              <Icon name="mapPin" className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {c.address || trap?.current_location}
                {trap?.status === '설치됨' && trap.current_location && trap.current_location !== c.address && (
                  <span className="text-slate-400"> · 현재 {trap.current_location}</span>
                )}
              </span>
            </p>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 px-3.5 py-3">
              <p className="text-[11px] font-bold text-slate-500">신고자·연락처</p>
              <p className="mt-0.5 text-sm font-semibold text-slate-900">
                {c.reporter_name || '이름 없음'}
                {c.reporter_phone ? (
                  <>
                    {' · '}
                    <a href={`tel:${c.reporter_phone.replace(/[^\d+]/g, '')}`} className="text-emerald-700 underline underline-offset-2">
                      {formatPhone(c.reporter_phone)}
                    </a>
                  </>
                ) : (
                  <span className="font-normal text-slate-400"> · 연락처 없음</span>
                )}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 px-3.5 py-3">
              <p className="text-[11px] font-bold text-slate-500">담당자</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                {assignee ? (
                  <>
                    <Avatar name={assignee.name} className="h-5 w-5 text-[10px]" />
                    {assignee.name}
                  </>
                ) : (
                  <span className="font-normal text-slate-400">지정 안 함</span>
                )}
              </p>
            </div>
          </div>

          {c.cat_desc && (
            <div className="mt-3 rounded-xl border border-slate-100 px-3.5 py-3">
              <p className="text-[11px] font-bold text-slate-500">고양이 특징</p>
              <p className="mt-0.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{c.cat_desc}</p>
            </div>
          )}
          {c.notes && (
            <div className="mt-3 rounded-xl border border-slate-100 px-3.5 py-3">
              <p className="text-[11px] font-bold text-slate-500">메모</p>
              <p className="mt-0.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{c.notes}</p>
            </div>
          )}
        </div>

        {/* ---------- 5단계 진행 표시 ---------- */}
        {stepIdx >= 0 && (
          <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-4 sm:px-6">
            <ol className="flex items-center">
              {CASE_STEPS.map((step, i) => {
                const done = stepIdx > i
                const current = stepIdx === i
                return (
                  <li key={step.key} className="flex min-w-0 flex-1 items-center last:flex-none">
                    <div className="flex flex-col items-center gap-1">
                      <span
                        className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold ring-2 ${
                          done
                            ? 'bg-emerald-600 text-white ring-emerald-600'
                            : current
                              ? 'bg-white text-emerald-700 ring-emerald-500'
                              : 'bg-white text-slate-400 ring-slate-200'
                        }`}
                      >
                        {done ? <Icon name="check" className="h-3.5 w-3.5" /> : i + 1}
                      </span>
                      <span
                        className={`whitespace-nowrap text-[11px] font-bold ${
                          done ? 'text-emerald-700' : current ? 'text-slate-900' : 'text-slate-400'
                        }`}
                      >
                        {step.label}
                      </span>
                    </div>
                    {i < CASE_STEPS.length - 1 && (
                      <span
                        className={`mx-1.5 mb-4 h-0.5 flex-1 rounded-full ${stepIdx > i ? 'bg-emerald-500' : 'bg-slate-200'}`}
                        aria-hidden="true"
                      />
                    )}
                  </li>
                )
              })}
            </ol>
          </div>
        )}
      </section>

      {/* ---------- 종결 배너 ---------- */}
      {c.closed_at && (
        <div className={`mb-5 rounded-2xl border px-4 py-3.5 text-sm sm:px-5 ${closedStyle}`}>
          <p className="font-bold">
            {c.status === '방사 완료'
              ? '방사 완료로 모든 과정이 끝났습니다.'
              : c.status === '미포획 종결'
                ? '포획 없이 철수해 종결된 건입니다.'
                : '취소 처리된 건입니다.'}
          </p>
          <p className="mt-0.5 text-xs opacity-80">
            종결 {fmtDateTimeFull(c.closed_at)}
            {c.close_reason ? ` · 사유: ${c.close_reason}` : ''}
          </p>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="min-w-0 space-y-5 lg:col-span-2">
          {/* ---------- 다음 할 일 ---------- */}
          <CaseActionPanel
            caseRow={c}
            traps={traps}
            hospitals={activeHospitals}
            firstCheckHours={settings.first_check_hours}
            withdrawDays={settings.withdraw_days}
            releaseAfterSurgeryDays={settings.release_after_surgery_days}
            trap={trap}
          />

          {/* ---------- 포획틀 ---------- */}
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
                <Icon name="inbox" className="h-[18px] w-[18px] text-emerald-600" />
                연결된 포획틀
              </h2>
              <Link href="/traps" className="text-xs font-semibold text-emerald-700 hover:underline">
                포획틀 현황 →
              </Link>
            </div>
            {!trap ? (
              <EmptyState
                icon="inbox"
                title="아직 배정된 포획틀이 없습니다"
                description={
                  open
                    ? "‘포획틀 설치 완료’를 기록하면 사용 가능한 포획틀이 자동으로 배정됩니다."
                    : '이 건에는 연결된 포획틀이 없습니다.'
                }
              />
            ) : (
              <div className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/traps/${trap.id}`} className="text-base font-extrabold text-slate-900 hover:text-emerald-700">
                        {trap.code}
                      </Link>
                      {trap.alias && <span className="text-sm text-slate-500">{trap.alias}</span>}
                      <TrapStatusBadge status={trap.status} dot />
                      {trap.current_case_id && trap.current_case_id !== c.id && (
                        <Badge className="bg-amber-50 text-amber-800 ring-amber-200">다른 건에 연결됨</Badge>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-slate-600">
                      현재 위치: <b className="font-semibold text-slate-800">{trap.current_location || '-'}</b>
                      {trap.status === '설치됨' && c.installed_at && (
                        <span className="text-slate-500"> · 설치 경과 {elapsedText(c.installed_at, now)}</span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      마지막 상태 변경 {fmtDateTime(trap.last_changed_at)}
                      {trap.last_cleaned_at ? ` · 마지막 세척 ${fmtDateTime(trap.last_cleaned_at)}` : ''}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {canRecover && <TrapRecoverButton trapId={trap.id} label="회수 처리" />}
                    <Link href={`/traps/${trap.id}`} className="btn btn-secondary btn-sm">
                      이력 보기
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* ---------- 일정 타임라인 ---------- */}
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
                <Icon name="calendar" className="h-[18px] w-[18px] text-emerald-600" />
                일정·처리 기록
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">{events.length}</span>
              </h2>
              <Link href="/calendar?view=list" className="text-xs font-semibold text-emerald-700 hover:underline">
                캘린더 →
              </Link>
            </div>
            {events.length === 0 ? (
              <EmptyState icon="calendar" title="아직 일정이 없습니다" />
            ) : (
              <ul>
                {events.map((ev) => {
                  const overdue = ev.status === '예정' && new Date(ev.starts_at).getTime() < now.getTime()
                  return (
                    <li key={ev.id} className="flex items-start gap-3 border-b border-slate-100 px-4 py-3 last:border-0 sm:px-5">
                      <EventTypeIcon type={ev.type} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-bold leading-snug ${
                            ev.status === '완료'
                              ? 'text-slate-500'
                              : ev.status === '취소'
                                ? 'text-slate-400 line-through decoration-slate-300'
                                : 'text-slate-900'
                          }`}
                        >
                          {ev.title}
                        </p>
                        <p className={`mt-0.5 text-xs ${overdue ? 'font-bold text-rose-600' : 'text-slate-500'}`}>
                          {fmtDateTime(ev.starts_at)}
                          {ev.status === '완료' && ev.completed_at ? ` · 완료 ${fmtDateTime(ev.completed_at)}` : ''}
                          {ev.assignee ? ` · ${ev.assignee.name}` : ''}
                        </p>
                        {(ev.location || ev.completion_note) && (
                          <p className="mt-0.5 text-xs text-slate-500">
                            {ev.location}
                            {ev.location && ev.completion_note ? ' · ' : ''}
                            {ev.completion_note}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <Badge className={EVENT_STATUS_STYLE[ev.status] ?? 'bg-slate-100 text-slate-600 ring-slate-200'}>
                          {ev.status}
                        </Badge>
                        {ev.auto && (
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
                            자동
                          </span>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {/* ---------- 연결된 일지 ---------- */}
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
                <Icon name="phone" className="h-[18px] w-[18px] text-emerald-600" />
                연결된 일지
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">{logs.length}</span>
              </h2>
              <Link href={`/logs/new?case_id=${c.id}`} className="text-xs font-semibold text-emerald-700 hover:underline">
                + 일지 추가
              </Link>
            </div>
            {logs.length === 0 ? (
              <EmptyState
                icon="phone"
                title="연결된 일지가 없습니다"
                description="이 현장에 대해 받은 연락을 일지로 남겨 두면 함께 모아 볼 수 있습니다."
              >
                <Link href={`/logs/new?case_id=${c.id}`} className="btn btn-primary btn-sm">
                  <Icon name="plus" className="h-4 w-4" />
                  일지 추가
                </Link>
              </EmptyState>
            ) : (
              <ul>
                {logs.map((log) => (
                  <li key={log.id} className="border-b border-slate-100 last:border-0">
                    <Link href={`/logs/${log.id}`} className="block px-4 py-3 transition hover:bg-slate-50 sm:px-5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-500">
                          {fmtDateTime(log.occurred_at)} · {log.channel} {log.direction} · {log.category}
                        </p>
                        <LogStatusBadge status={log.status} />
                      </div>
                      <p className="mt-1 text-sm font-bold text-slate-900">
                        {log.contact_name || '이름 없음'}
                        {log.contact_phone && (
                          <span className="ml-1.5 text-xs font-medium text-slate-500">{maskPhone(log.contact_phone)}</span>
                        )}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[13px] leading-relaxed text-slate-600">{log.content}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* ---------- 오른쪽: 상세 정보 ---------- */}
        <div className="min-w-0 space-y-5">
          <section className="card overflow-hidden">
            <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <h2 className="text-[15px] font-bold text-slate-900">건 상세 정보</h2>
            </div>
            <div className="divide-y divide-slate-100 px-4 sm:px-5">
              <InfoRow label="등록">{fmtDateTimeFull(c.created_at)}</InfoRow>
              {createdBy && <InfoRow label="등록자">{createdBy.name}</InfoRow>}
              <InfoRow label="예상 마릿수">
                {c.expected_count != null ? `${c.expected_count}마리` : <span className="text-slate-400">미입력</span>}
              </InfoRow>
              {c.planned_install_at && (
                <InfoRow label="설치 예정">
                  {c.status === '설치 예정' && new Date(c.planned_install_at).getTime() < now.getTime() ? (
                    <span className="font-bold text-rose-600">{fmtDateTimeFull(c.planned_install_at)}</span>
                  ) : (
                    fmtDateTimeFull(c.planned_install_at)
                  )}
                </InfoRow>
              )}
              {c.installed_at && <InfoRow label="설치 완료">{fmtDateTimeFull(c.installed_at)}</InfoRow>}
              {c.caught_at && <InfoRow label="포획">{fmtDateTimeFull(c.caught_at)}</InfoRow>}
              {(hospital || c.delivered_at) && (
                <InfoRow label="병원">
                  {hospital ? hospital.name : ''}
                  {c.delivered_at && (
                    <span className="block text-xs font-normal text-slate-500">{fmtDateTimeFull(c.delivered_at)}</span>
                  )}
                </InfoRow>
              )}
              {c.hospital_pickup_at && <InfoRow label="병원 인수 예정">{fmtDateTimeFull(c.hospital_pickup_at)}</InfoRow>}
              {c.surgery_planned_at && (
                <InfoRow label="수술 예정">{fmtDateTimeFull(c.surgery_planned_at)}</InfoRow>
              )}
              {c.surgery_at && (
                <InfoRow label="수술 완료">
                  {fmtDateTimeFull(c.surgery_at)}
                  {(c.cat_sex || c.neutered != null) && (
                    <span className="block text-xs font-normal text-slate-500">
                      {[c.cat_sex, c.neutered ? '중성화 완료' : '중성화 안 함', c.ear_tipped ? '귀 표식' : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  )}
                </InfoRow>
              )}
              {c.surgery_note && (
                <InfoRow label="수술 메모">
                  <span className="whitespace-pre-wrap font-normal text-slate-700">{c.surgery_note}</span>
                </InfoRow>
              )}
              {c.release_planned_at && (
                <InfoRow label="방사 예정">{fmtDateTimeFull(c.release_planned_at)}</InfoRow>
              )}
              {c.released_at && (
                <InfoRow label="방사 완료">
                  {fmtDateTimeFull(c.released_at)}
                  {c.release_place && (
                    <span className="block text-xs font-normal text-slate-500">{c.release_place}</span>
                  )}
                </InfoRow>
              )}
              {c.trap_recovered_at && (
                <InfoRow label="포획틀 회수">{fmtDateTimeFull(c.trap_recovered_at)}</InfoRow>
              )}
              {c.closed_at && <InfoRow label="종결">{fmtDateTimeFull(c.closed_at)}</InfoRow>}
              {c.close_reason && (
                <InfoRow label="종결 사유">
                  <span className="whitespace-pre-wrap font-normal text-slate-700">{c.close_reason}</span>
                </InfoRow>
              )}
            </div>
          </section>

          <section className="card space-y-2 p-4 sm:p-5">
            <Link href={`/tnr/new?copy=${c.id}`} className="btn btn-secondary w-full">
              <Icon name="plus" className="h-4 w-4" />
              같은 현장에 새 TNR 건 추가
            </Link>
            <Link href={`/logs/new?case_id=${c.id}`} className="btn btn-secondary w-full">
              <Icon name="phone" className="h-4 w-4" />
              이 건에 일지 추가
            </Link>
            {hospital?.phone && (
              <a href={`tel:${hospital.phone.replace(/[^\d+]/g, '')}`} className="btn btn-secondary w-full">
                <Icon name="hospital" className="h-4 w-4" />
                {hospital.name} 전화하기
              </a>
            )}
            <p className="pt-1 text-center text-[11px] leading-relaxed text-slate-400">
              한 TNR 건은 고양이 한 마리 기준입니다. 같은 현장에 고양이가 여러 마리면 건을 따로 등록하세요.
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}
