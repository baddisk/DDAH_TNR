'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Sheet, FormMessage } from './Sheet'
import { EventForm, EMPTY_EVENT_VALUES, type EventFormValues } from './EventForm'
import { EventTypeIcon } from './EventCard'
import { Icon } from './Icons'
import { Badge, InfoRow } from './ui'
import { EVENT_TYPE_STYLE, WORKFLOW_EVENT_TYPES } from '@/lib/constants'
import { fmtDateTimeFull, fmtEventTime, kstInputValue, relativeText } from '@/lib/format'
import {
  completeEventAction,
  deleteEventAction,
  reopenEventAction,
  updateEventAction,
  createEventAction,
  type EventInput,
} from '@/lib/actions/events'
import type { CaseLite, EventView } from '@/lib/types'

type Person = { id: string; name: string; active?: boolean }

function errorOrNull(res: { ok: true } | { ok: false; error: string }): string | null {
  return res.ok ? null : res.error
}

export function EventDetailSheet({
  event,
  onClose,
  profiles,
  cases,
}: {
  event: EventView | null
  onClose: () => void
  profiles: Person[]
  cases: Pick<CaseLite, 'id' | 'case_no' | 'site_name'>[]
}) {
  if (!event) return null
  return <EventDetailSheetInner key={event.id} event={event} onClose={onClose} profiles={profiles} cases={cases} />
}

function EventDetailSheetInner({
  event,
  onClose,
  profiles,
  cases,
}: {
  event: EventView
  onClose: () => void
  profiles: Person[]
  cases: Pick<CaseLite, 'id' | 'case_no' | 'site_name'>[]
}) {
  const router = useRouter()
  const [editing, setEditing] = useState(false)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const style = EVENT_TYPE_STYLE[event.type]
  const nowIso = new Date().toISOString()
  const overdue = event.status === '예정' && new Date(event.starts_at).getTime() < Date.now()
  const isWorkflowPending =
    event.auto && event.status === '예정' && WORKFLOW_EVENT_TYPES.includes(event.type) && !!event.case_id

  // 비활성 담당자/목록에 없는 건도 선택지에 포함
  const people: Person[] = [...profiles]
  if (event.assignee && !people.some((p) => p.id === event.assignee_id)) {
    people.push({ id: event.assignee.id, name: `${event.assignee.name} (비활성)` })
  }
  const caseOptions = [...cases]
  if (event.case && !caseOptions.some((c) => c.id === event.case_id)) {
    caseOptions.push({ id: event.case.id, case_no: event.case.case_no, site_name: event.case.site_name })
  }

  async function handleComplete(newLogAfter: boolean) {
    setBusy(true)
    setError(null)
    const res = await completeEventAction(event.id, note)
    setBusy(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    if (newLogAfter && event.log_id) {
      router.push(`/logs/new?followup=${event.log_id}`)
      return
    }
    onClose()
    router.refresh()
  }

  async function handleReopen() {
    setBusy(true)
    setError(null)
    const res = await reopenEventAction(event.id)
    setBusy(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    onClose()
    router.refresh()
  }

  async function handleDelete() {
    if (!window.confirm('이 일정을 삭제할까요? 되돌릴 수 없습니다.')) return
    setBusy(true)
    setError(null)
    const res = await deleteEventAction(event.id)
    setBusy(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    onClose()
    router.refresh()
  }

  async function handleUpdate(input: EventInput): Promise<string | null> {
    const res = await updateEventAction(event.id, input)
    if (!res.ok) return res.error
    onClose()
    router.refresh()
    return null
  }

  if (editing) {
    const initial: EventFormValues = {
      title: event.title,
      type: event.type,
      starts_at: kstInputValue(event.starts_at),
      ends_at: event.ends_at ? kstInputValue(event.ends_at) : '',
      all_day: event.all_day,
      assignee_id: event.assignee_id ?? '',
      case_id: event.case_id ?? '',
      location: event.location ?? '',
      notes: event.notes ?? '',
    }
    return (
      <Sheet open onClose={onClose} title="일정 변경">
        <EventForm
          initial={initial}
          submitLabel="변경 저장"
          onSubmit={handleUpdate}
          onCancel={() => setEditing(false)}
          people={people}
          cases={caseOptions}
        />
      </Sheet>
    )
  }

  return (
    <Sheet open onClose={onClose} title="일정 상세">
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          <EventTypeIcon type={event.type} />
          <div className="min-w-0 flex-1">
            <p className="text-base font-bold leading-snug text-slate-900">{event.title}</p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <Badge className={style.chip}>{event.type}</Badge>
              {event.auto && <Badge className="bg-slate-100 text-slate-600 ring-slate-200">자동 생성</Badge>}
              {event.status === '완료' && (
                <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">완료</Badge>
              )}
              {event.status === '예정' && !overdue && (
                <Badge className="bg-sky-50 text-sky-700 ring-sky-200">예정</Badge>
              )}
              {overdue && (
                <Badge className="bg-rose-50 text-rose-700 ring-rose-200">기한 지남</Badge>
              )}
            </div>
          </div>
        </div>

        {overdue && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-semibold text-rose-700">
            <Icon name="alert" className="h-4 w-4 shrink-0" />
            {relativeText(event.starts_at, nowIso)} — 예정 시각이 지났습니다.
          </div>
        )}

        <div className="divide-y divide-slate-100 rounded-xl border border-slate-100 px-3.5">
          <InfoRow label="일시">
            <span className={overdue ? 'text-rose-600' : ''}>
              {fmtDateTimeFull(event.starts_at)}
              {event.all_day ? ' (하루 종일)' : ''}
            </span>
            {!event.all_day && <span className="block text-xs font-normal text-slate-400">{fmtEventTime(event.starts_at, nowIso)}</span>}
          </InfoRow>
          {event.ends_at && (
            <InfoRow label="종료">{fmtDateTimeFull(event.ends_at)}</InfoRow>
          )}
          <InfoRow label="담당자">{event.assignee?.name || <span className="text-slate-400">지정 안 함</span>}</InfoRow>
          {event.location && <InfoRow label="장소">{event.location}</InfoRow>}
          <InfoRow label="연결 TNR">
            {event.case ? (
              <Link href={`/tnr/${event.case.id}`} className="link">
                {event.case.case_no} · {event.case.site_name}
              </Link>
            ) : (
              <span className="text-slate-400">없음</span>
            )}
          </InfoRow>
          {event.log_id && (
            <InfoRow label="연결 일지">
              <Link href={`/logs/${event.log_id}`} className="link">
                일지 보기 →
              </Link>
            </InfoRow>
          )}
          {event.notes && (
            <InfoRow label="메모">
              <span className="whitespace-pre-wrap font-normal text-slate-700">{event.notes}</span>
            </InfoRow>
          )}
          {event.status === '완료' && (
            <>
              <InfoRow label="완료 시각">
                {event.completed_at ? fmtDateTimeFull(event.completed_at) : '-'}
              </InfoRow>
              {event.completion_note && (
                <InfoRow label="처리 메모">
                  <span className="whitespace-pre-wrap font-normal text-slate-700">{event.completion_note}</span>
                </InfoRow>
              )}
            </>
          )}
        </div>

        {event.case && event.auto && event.case.status === '취소' && event.status === '예정' && (
          <FormMessage warning="연결된 TNR 건이 종결되어 이 일정은 곧 정리됩니다." />
        )}

        <FormMessage error={error} />

        {/* ---------- 상태별 동작 ---------- */}
        {event.status === '예정' && isWorkflowPending && (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-sm leading-relaxed text-sky-900">
              TNR 단계에서 자동으로 만들어진 일정입니다. 단계 변경은 TNR 건 화면에서 처리하세요.
            </div>
            <Link href={`/tnr/${event.case_id}`} className="btn btn-primary w-full">
              <Icon name="paw" className="h-4 w-4" />
              TNR 건에서 처리하기
            </Link>
            <button type="button" onClick={onClose} className="btn btn-secondary w-full">
              닫기
            </button>
          </div>
        )}

        {event.status === '예정' && !isWorkflowPending && (
          <div className="space-y-3">
            <label className="block">
              <span className="label">처리 메모 (선택)</span>
              <input
                className="input"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="예: 유선 연락 완료, 3시에 다시 전화"
              />
            </label>

            {event.log_id && event.type === '후속 연락' ? (
              <>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleComplete(true)}
                  className="btn btn-primary w-full"
                >
                  <Icon name="check" className="h-4 w-4" />
                  {busy ? '처리 중…' : '완료하고 새 일지 작성'}
                </button>
                <button type="button" disabled={busy} onClick={() => handleComplete(false)} className="btn btn-secondary w-full">
                  완료만 하기
                </button>
                <p className="text-xs leading-relaxed text-slate-500">
                  완료하면 원래 일지가 ‘완료’로 바뀌고, 이어서 새 통화·메시지 일지를 작성할 수 있습니다.
                </p>
              </>
            ) : (
              <button type="button" disabled={busy} onClick={() => handleComplete(false)} className="btn btn-primary w-full">
                <Icon name="check" className="h-4 w-4" />
                {busy
                  ? '처리 중…'
                  : event.type === '세척·소독' && event.auto
                    ? '세척·소독 완료 (포획틀 사용 가능으로)'
                    : '완료 처리'}
              </button>
            )}

            {!event.auto && (
              <div className="flex gap-2 pt-1">
                <button type="button" onClick={() => setEditing(true)} disabled={busy} className="btn btn-secondary flex-1">
                  <Icon name="edit" className="h-4 w-4" />
                  일정 변경
                </button>
                <button type="button" onClick={handleDelete} disabled={busy} className="btn btn-danger flex-1">
                  <Icon name="trash" className="h-4 w-4" />
                  삭제
                </button>
              </div>
            )}
          </div>
        )}

        {event.status === '완료' && (
          <div className="space-y-2.5">
            {event.log_id && event.type === '후속 연락' && (
              <Link href={`/logs/new?followup=${event.log_id}`} className="btn btn-primary w-full">
                <Icon name="phone" className="h-4 w-4" />
                새 통화·메시지 일지 작성
              </Link>
            )}
            {event.case && (
              <Link href={`/tnr/${event.case_id}`} className="btn btn-secondary w-full">
                TNR 건 보기
              </Link>
            )}
            {!event.auto ? (
              <>
                <button type="button" disabled={busy} onClick={handleReopen} className="btn btn-secondary w-full">
                  <Icon name="refresh" className="h-4 w-4" />
                  완료 되돌리기
                </button>
                <button type="button" disabled={busy} onClick={handleDelete} className="btn btn-danger w-full">
                  <Icon name="trash" className="h-4 w-4" />
                  일정 삭제
                </button>
              </>
            ) : (
              <p className="text-center text-xs text-slate-400">자동 생성 일정의 완료 되돌리기는 지원하지 않습니다.</p>
            )}
          </div>
        )}
      </div>
    </Sheet>
  )
}

/* ============================================================
   새 일정 추가 시트
   ============================================================ */

export function EventCreateSheet({
  open,
  onClose,
  profiles,
  cases,
  defaultDate,
  defaultCaseId,
}: {
  open: boolean
  onClose: () => void
  profiles: Person[]
  cases: Pick<CaseLite, 'id' | 'case_no' | 'site_name'>[]
  defaultDate: string
  defaultCaseId?: string
}) {
  if (!open) return null
  return (
    <EventCreateSheetInner
      onClose={onClose}
      profiles={profiles}
      cases={cases}
      defaultDate={defaultDate}
      defaultCaseId={defaultCaseId}
    />
  )
}

function EventCreateSheetInner({
  onClose,
  profiles,
  cases,
  defaultDate,
  defaultCaseId,
}: {
  onClose: () => void
  profiles: Person[]
  cases: Pick<CaseLite, 'id' | 'case_no' | 'site_name'>[]
  defaultDate: string
  defaultCaseId?: string
}) {
  const router = useRouter()
  const activePeople = profiles.filter((p) => p.active !== false)

  async function handleCreate(input: EventInput): Promise<string | null> {
    const res = await createEventAction(input)
    if (!res.ok) return res.error
    onClose()
    router.refresh()
    return null
  }

  return (
    <Sheet open onClose={onClose} title="새 일정 추가">
      <EventForm
        initial={{
          ...EMPTY_EVENT_VALUES,
          starts_at: `${defaultDate}T10:00`,
          case_id: defaultCaseId ?? '',
        }}
        submitLabel="일정 추가"
        onSubmit={handleCreate}
        onCancel={onClose}
        people={activePeople}
        cases={cases}
      />
    </Sheet>
  )
}
