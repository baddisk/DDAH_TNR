import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireProfile } from '@/lib/auth'
import { fetchLookups } from '@/lib/queries'
import {
  addDaysKey,
  fmtDateTime,
  fmtDateTimeFull,
  formatPhone,
  kstDateKey,
  kstInputValue,
  maskPhone,
} from '@/lib/format'
import type { AppEvent, AuditLog, ContactLog } from '@/lib/types'
import { Icon } from '@/components/Icons'
import {
  Badge,
  CaseStatusBadge,
  EmptyState,
  InfoRow,
  LogStatusBadge,
  PageHeader,
} from '@/components/ui'
import { EventTypeIcon } from '@/components/EventCard'
import { LogDetailActions } from './LogDetailActions'

export const metadata = { title: '일지 상세' }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const CHANNEL_EMOJI: Record<string, string> = {
  전화: '📞',
  문자: '💬',
  카카오톡: '💬',
  방문: '🚪',
  기타: '📝',
}

const EVENT_STATUS_STYLE: Record<string, string> = {
  예정: 'bg-amber-50 text-amber-800 ring-amber-200',
  완료: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  취소: 'bg-slate-100 text-slate-500 ring-slate-200',
}

export default async function LogDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID_RE.test(id)) notFound()

  const { supabase, profile } = await requireProfile()

  const [logRes, lookups, auditRes, eventsRes] = await Promise.all([
    supabase.from('contact_logs').select('*').eq('id', id).is('deleted_at', null).maybeSingle(),
    fetchLookups(),
    supabase
      .from('audit_logs')
      .select('*')
      .eq('table_name', 'contact_logs')
      .eq('record_id', id)
      .order('created_at', { ascending: true })
      .limit(20),
    supabase
      .from('events')
      .select('*')
      .eq('log_id', id)
      .order('starts_at', { ascending: true }),
  ])

  const log = logRes.data as ContactLog | null
  if (!log) notFound()

  // 같은 전화번호·같은 TNR 건의 이전 일지 (원문의 전화번호/건 정보가 필요해 두 번째 단계에서 조회)
  const relatedRes = await (() => {
    const parts: string[] = []
    if (log.phone_digits && /^\d+$/.test(log.phone_digits)) parts.push(`phone_digits.eq.${log.phone_digits}`)
    if (log.case_id) parts.push(`case_id.eq.${log.case_id}`)
    if (parts.length === 0) return Promise.resolve({ data: [] as ContactLog[] })
    return supabase
      .from('contact_logs')
      .select('*')
      .is('deleted_at', null)
      .neq('id', log.id)
      .or(parts.join(','))
      .order('occurred_at', { ascending: false })
      .limit(8)
  })()

  const events = (eventsRes.data ?? []) as AppEvent[]
  const relatedLogs = (relatedRes.data ?? []) as ContactLog[]
  const audits = (auditRes.data ?? []) as AuditLog[]

  const profileMap = new Map(lookups.profiles.map((p) => [p.id, p]))
  const caseMap = new Map(lookups.cases.map((c) => [c.id, c]))

  const assignee = log.assignee_id ? profileMap.get(log.assignee_id) : undefined
  const linkedCase = log.case_id ? caseMap.get(log.case_id) : undefined
  const pendingFollowUp = events.find((e) => e.type === '후속 연락' && e.status === '예정') ?? null
  const anyPending = events.some((e) => e.status === '예정')

  const backHref = `/logs?date=${kstDateKey(log.occurred_at)}`
  const tomorrowAt = `${addDaysKey(kstDateKey(new Date()), 1)}T10:00`
  const defaultFollowUpAt = pendingFollowUp ? kstInputValue(pendingFollowUp.starts_at) : tomorrowAt
  const updated = new Date(log.updated_at).getTime() - new Date(log.created_at).getTime() > 2000

  return (
    <div className="mx-auto max-w-3xl">
      <div className="no-print mb-3 flex items-center justify-between gap-2">
        <Link href={backHref} className="btn btn-ghost btn-sm -ml-2">
          <Icon name="chevronLeft" className="h-4 w-4" />
          그날 일지
        </Link>
        <Link href={`/logs/${log.id}/edit`} className="btn btn-secondary btn-sm">
          <Icon name="edit" className="h-4 w-4" />
          수정
        </Link>
      </div>

      <PageHeader title="일지 상세" subtitle={fmtDateTimeFull(log.occurred_at)} />

      <div className="space-y-5">
        {/* ---------- 본문 ---------- */}
        <article className="card overflow-hidden">
          <div className="border-b border-slate-100 p-4 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-slate-100 text-slate-700 ring-slate-200">
                {CHANNEL_EMOJI[log.channel] ?? '📝'} {log.channel} · {log.direction}
              </Badge>
              <Badge className="bg-emerald-50 text-emerald-800 ring-emerald-200">{log.category}</Badge>
              <LogStatusBadge status={log.status} />
              {pendingFollowUp && (
                <Badge className="bg-amber-50 text-amber-800 ring-amber-200">
                  후속 예정 {fmtDateTime(pendingFollowUp.starts_at)}
                </Badge>
              )}
            </div>

            <h1 className="mt-3 text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
              {log.contact_name || '이름 없음'}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              {log.contact_phone ? formatPhone(log.contact_phone) : '연락처 없음'}
              <span className="mx-1.5 text-slate-300">|</span>
              {fmtDateTimeFull(log.occurred_at)}
            </p>

            <p className="mt-5 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-slate-800">
              {log.content}
            </p>
          </div>

          <div className="space-y-4 p-4 sm:p-6">
            <LogDetailActions
              logId={log.id}
              status={log.status}
              hasPendingFollowUp={anyPending}
              defaultFollowUpAt={defaultFollowUpAt}
              defaultAssigneeId={log.assignee_id ?? profile.id}
              profiles={activeOrProfiles(lookups.profiles)}
              backHref={backHref}
            />

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-100 px-3.5">
              <InfoRow label="담당자">
                {assignee ? assignee.name : <span className="text-slate-400">지정 안 함</span>}
              </InfoRow>
              <InfoRow label="연결 TNR 건">
                {linkedCase ? (
                  <Link href={`/tnr/${linkedCase.id}`} className="link">
                    {linkedCase.case_no} · {linkedCase.site_name} →
                  </Link>
                ) : log.case_id ? (
                  <Link href={`/tnr/${log.case_id}`} className="link">
                    TNR 건 보기 →
                  </Link>
                ) : (
                  <span className="text-slate-400">연결 안 됨</span>
                )}
              </InfoRow>
              <InfoRow label="후속 일정">
                {pendingFollowUp ? (
                  <span className="font-semibold text-amber-700">
                    {fmtDateTimeFull(pendingFollowUp.starts_at)}
                  </span>
                ) : log.follow_up_at && log.follow_up_done ? (
                  <span className="text-emerald-700">완료됨</span>
                ) : log.follow_up_at ? (
                  <span className="text-slate-500">{fmtDateTimeFull(log.follow_up_at)} (일정 없음)</span>
                ) : (
                  <span className="text-slate-400">없음</span>
                )}
              </InfoRow>
              <InfoRow label="작성">{fmtDateTimeFull(log.created_at)}</InfoRow>
              {updated && <InfoRow label="마지막 수정">{fmtDateTimeFull(log.updated_at)}</InfoRow>}
            </div>
          </div>
        </article>

        {/* ---------- TNR 연결 ---------- */}
        {linkedCase ? (
          <section className="card flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Icon name="paw" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">
                  {linkedCase.case_no} · {linkedCase.site_name}
                </p>
                <div className="mt-1">
                  <CaseStatusBadge status={linkedCase.status} />
                </div>
              </div>
            </div>
            <Link href={`/tnr/${linkedCase.id}`} className="btn btn-secondary btn-sm shrink-0">
              TNR 건 보기
              <Icon name="arrowRight" className="h-4 w-4" />
            </Link>
          </section>
        ) : (
          <section className="card flex flex-wrap items-center justify-between gap-3 border-emerald-200 bg-emerald-50/50 p-4 sm:p-5">
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900">이 연락을 TNR 건으로 관리할까요?</p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                일지의 이름·연락처·내용이 새 TNR 건에 자동으로 채워지고, 설치 일정이 잡힙니다.
              </p>
            </div>
            <Link href={`/tnr/new?from_log=${log.id}`} className="btn btn-primary btn-sm shrink-0">
              <Icon name="paw" className="h-4 w-4" />
              TNR 건 만들기
            </Link>
          </section>
        )}

        {/* ---------- 연결된 일정 ---------- */}
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
            <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
              <Icon name="calendar" className="h-[18px] w-[18px] text-emerald-600" />
              연결된 일정
              {events.length > 0 && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
                  {events.length}
                </span>
              )}
            </h2>
            <Link href="/calendar?view=list" className="text-xs font-semibold text-emerald-700 hover:underline">
              캘린더 →
            </Link>
          </div>
          {events.length === 0 ? (
            <EmptyState
              icon="calendar"
              title="연결된 일정이 없습니다"
              description="위의 ‘후속 일정 잡기’로 다시 연락할 날짜를 정해 두세요."
            />
          ) : (
            <ul>
              {events.map((ev) => (
                <li
                  key={ev.id}
                  className="flex items-start gap-3 border-b border-slate-100 px-4 py-3 last:border-0 sm:px-5"
                >
                  <EventTypeIcon type={ev.type} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-900">{ev.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {fmtDateTime(ev.starts_at)}
                      {ev.assignee_id && profileMap.get(ev.assignee_id)
                        ? ` · ${profileMap.get(ev.assignee_id)?.name}`
                        : ''}
                      {ev.status === '완료' && ev.completed_at ? ` · 완료 ${fmtDateTime(ev.completed_at)}` : ''}
                    </p>
                    {ev.completion_note && (
                      <p className="mt-0.5 text-xs text-slate-500">메모: {ev.completion_note}</p>
                    )}
                  </div>
                  <Badge className={EVENT_STATUS_STYLE[ev.status] ?? 'bg-slate-100 text-slate-600 ring-slate-200'}>
                    {ev.status}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ---------- 같은 연락처·건의 이전 기록 ---------- */}
        {relatedLogs.length > 0 && (
          <section className="card overflow-hidden">
            <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
                <Icon name="phone" className="h-[18px] w-[18px] text-emerald-600" />
                같은 연락처·건의 다른 기록
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
                  {relatedLogs.length}
                </span>
              </h2>
            </div>
            <ul>
              {relatedLogs.map((rl) => (
                <li key={rl.id} className="border-b border-slate-100 last:border-0">
                  <Link href={`/logs/${rl.id}`} className="block px-4 py-3 transition hover:bg-slate-50 sm:px-5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-slate-500">
                        {fmtDateTime(rl.occurred_at)} · {rl.channel} {rl.direction}
                      </p>
                      <LogStatusBadge status={rl.status} />
                    </div>
                    <p className="mt-1 text-sm font-bold text-slate-900">
                      {rl.contact_name || '이름 없음'}
                      {rl.contact_phone && (
                        <span className="ml-1.5 text-xs font-medium text-slate-500">{maskPhone(rl.contact_phone)}</span>
                      )}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[13px] leading-relaxed text-slate-600">{rl.content}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* ---------- 수정 이력 ---------- */}
        <section className="card overflow-hidden">
          <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5">
            <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
              <Icon name="clock" className="h-[18px] w-[18px] text-emerald-600" />
              기록 이력
            </h2>
          </div>
          <ul className="px-4 py-2 sm:px-5">
            {audits.length > 0 ? (
              audits.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="font-medium text-slate-700">
                    {a.action === 'insert' ? '작성' : a.action === 'update' ? '수정' : '삭제'}
                    <span className="ml-1.5 text-xs text-slate-500">
                      {a.actor_id ? profileMap.get(a.actor_id)?.name ?? '알 수 없음' : '시스템'}
                    </span>
                  </span>
                  <span className="text-xs text-slate-500">{fmtDateTime(a.created_at)}</span>
                </li>
              ))
            ) : (
              <>
                <li className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="text-slate-600">작성</span>
                  <span className="text-xs text-slate-500">
                    {fmtDateTime(log.created_at)}
                    {log.created_by && profileMap.get(log.created_by) ? ` · ${profileMap.get(log.created_by)?.name}` : ''}
                  </span>
                </li>
                {updated && (
                  <li className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="text-slate-600">수정</span>
                    <span className="text-xs text-slate-500">{fmtDateTime(log.updated_at)}</span>
                  </li>
                )}
              </>
            )}
          </ul>
        </section>
      </div>
    </div>
  )
}

function activeOrProfiles(profiles: { id: string; name: string; active: boolean }[]) {
  return profiles
}
