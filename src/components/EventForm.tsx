'use client'

import { useState } from 'react'
import { EVENT_TYPES, type EventType } from '@/lib/types'
import type { EventInput } from '@/lib/actions/events'
import { fromKstInput } from '@/lib/format'
import { FormMessage } from './Sheet'

export type EventFormValues = {
  title: string
  type: EventType
  starts_at: string // datetime-local (KST)
  ends_at: string // datetime-local (KST) 또는 ''
  all_day: boolean
  assignee_id: string
  case_id: string
  location: string
  notes: string
}

export const EMPTY_EVENT_VALUES: EventFormValues = {
  title: '',
  type: '기타',
  starts_at: '',
  ends_at: '',
  all_day: false,
  assignee_id: '',
  case_id: '',
  location: '',
  notes: '',
}

export function EventForm({
  initial,
  submitLabel = '저장',
  onSubmit,
  onCancel,
  people,
  cases,
}: {
  initial: EventFormValues
  submitLabel?: string
  /** 오류 메시지를 반환하면 실패, null 이면 성공 */
  onSubmit: (input: EventInput) => Promise<string | null>
  onCancel?: () => void
  people: { id: string; name: string }[]
  cases: { id: string; case_no: string; site_name: string }[]
}) {
  const [v, setV] = useState<EventFormValues>(initial)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function set<K extends keyof EventFormValues>(key: K, value: EventFormValues[K]) {
    setV((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!v.title.trim()) {
      setError('일정 제목을 입력하세요.')
      return
    }
    const startsAt = fromKstInput(v.starts_at)
    if (!startsAt) {
      setError('시작 일시를 입력하세요.')
      return
    }
    const endsAt = fromKstInput(v.ends_at)
    if (endsAt && endsAt < startsAt) {
      setError('종료 일시는 시작 일시보다 늦어야 합니다.')
      return
    }
    setBusy(true)
    const err = await onSubmit({
      title: v.title.trim(),
      type: v.type,
      starts_at: startsAt,
      ends_at: endsAt,
      all_day: v.all_day,
      assignee_id: v.assignee_id || null,
      location: v.location,
      notes: v.notes,
      case_id: v.case_id || null,
    })
    setBusy(false)
    if (err) setError(err)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <label className="block">
        <span className="label">
          제목<span className="ml-0.5 text-rose-500">*</span>
        </span>
        <input
          className="input"
          value={v.title}
          onChange={(e) => set('title', e.target.value)}
          placeholder="예: 보호소 방문 상담, 약속"
          maxLength={120}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="label">유형</span>
          <select className="input" value={v.type} onChange={(e) => set('type', e.target.value as EventType)}>
            {EVENT_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="label">담당자</span>
          <select className="input" value={v.assignee_id} onChange={(e) => set('assignee_id', e.target.value)}>
            <option value="">지정 안 함</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="label">
            시작 일시<span className="ml-0.5 text-rose-500">*</span>
          </span>
          <input
            className="input"
            type="datetime-local"
            value={v.starts_at}
            onChange={(e) => set('starts_at', e.target.value)}
          />
        </label>
        <label className="block">
          <span className="label">종료 일시 (선택)</span>
          <input
            className="input"
            type="datetime-local"
            value={v.ends_at}
            onChange={(e) => set('ends_at', e.target.value)}
          />
        </label>
      </div>

      <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm font-medium text-slate-700">
        <input
          type="checkbox"
          className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
          checked={v.all_day}
          onChange={(e) => set('all_day', e.target.checked)}
        />
        하루 종일 일정으로 표시
      </label>

      <label className="block">
        <span className="label">연결 TNR 건 (선택)</span>
        <select className="input" value={v.case_id} onChange={(e) => set('case_id', e.target.value)}>
          <option value="">연결 안 함</option>
          {cases.map((c) => (
            <option key={c.id} value={c.id}>
              {c.case_no} · {c.site_name}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className="label">장소 (선택)</span>
        <input
          className="input"
          value={v.location}
          onChange={(e) => set('location', e.target.value)}
          placeholder="예: 보호소, ○○리 일대"
        />
      </label>

      <label className="block">
        <span className="label">메모 (선택)</span>
        <textarea
          className="input"
          rows={3}
          value={v.notes}
          onChange={(e) => set('notes', e.target.value)}
          placeholder="준비물, 연락처 등"
        />
      </label>

      <FormMessage error={error} />

      <div className="flex gap-2 pt-1">
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={busy} className="btn btn-secondary flex-1">
            취소
          </button>
        )}
        <button type="submit" disabled={busy} className="btn btn-primary flex-[2]">
          {busy ? '저장 중…' : submitLabel}
        </button>
      </div>
    </form>
  )
}
