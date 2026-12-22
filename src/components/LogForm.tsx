'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { FormMessage } from './Sheet'
import { Icon } from './Icons'
import { Field, Pill } from './ui'
import { saveLogAction } from '@/lib/actions/logs'
import { completeEventAction } from '@/lib/actions/events'
import {
  CATEGORIES,
  CHANNELS,
  DIRECTIONS,
  LOG_STATUSES,
  type Category,
  type Channel,
  type Direction,
  type LogStatus,
} from '@/lib/types'
import { addDaysKey, fromKstInput, kstDateKey, kstTimeKey } from '@/lib/format'

export type LogFormInitial = {
  occurred_at: string // datetime-local (KST)
  channel: Channel
  direction: Direction
  contact_name: string
  contact_phone: string
  category: Category
  content: string
  status: LogStatus
  assignee_id: string
  case_id: string
  follow_up: boolean
  follow_up_at: string // datetime-local (KST) 또는 ''
  follow_up_assignee_id: string
}

export function LogForm({
  mode,
  logId,
  initial,
  profiles,
  cases,
  completeEventId,
  cancelHref,
}: {
  mode: 'create' | 'edit'
  logId?: string
  initial: LogFormInitial
  profiles: { id: string; name: string; active: boolean }[]
  cases: { id: string; case_no: string; site_name: string }[]
  completeEventId?: string | null
  cancelHref: string
}) {
  const router = useRouter()
  const [v, setV] = useState<LogFormInitial>(initial)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState<{ id: string; warning?: string } | null>(null)

  const people = profiles.filter((p) => p.active || p.id === initial.assignee_id || p.id === v.follow_up_assignee_id)

  function set<K extends keyof LogFormInitial>(key: K, value: LogFormInitial[K]) {
    setV((prev) => ({ ...prev, [key]: value }))
  }

  function toggleFollowUp(on: boolean) {
    setV((prev) => {
      if (!on) return { ...prev, follow_up: false }
      const nextAt =
        prev.follow_up_at ||
        `${addDaysKey(kstDateKey(new Date()), 1)}T${kstTimeKey(new Date())}`
      return {
        ...prev,
        follow_up: true,
        follow_up_at: nextAt,
        follow_up_assignee_id: prev.follow_up_assignee_id || prev.assignee_id,
      }
    })
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!v.content.trim()) {
      setError('통화·문자 내용을 입력하세요.')
      return
    }
    const occurredAt = fromKstInput(v.occurred_at)
    if (!occurredAt) {
      setError('발생 일시를 입력하세요.')
      return
    }
    const followUpAt = v.follow_up ? fromKstInput(v.follow_up_at) : null
    if (v.follow_up && !followUpAt) {
      setError('후속 일정 일시를 입력하세요.')
      return
    }

    setBusy(true)
    const res = await saveLogAction(
      {
        occurred_at: occurredAt,
        channel: v.channel,
        direction: v.direction,
        contact_name: v.contact_name,
        contact_phone: v.contact_phone,
        category: v.category,
        content: v.content,
        status: v.status,
        assignee_id: v.assignee_id || null,
        case_id: v.case_id || null,
        follow_up: v.follow_up,
        follow_up_at: followUpAt,
        follow_up_assignee_id: v.follow_up_assignee_id || null,
      },
      logId,
    )

    if (!res.ok) {
      setBusy(false)
      setError(res.error)
      return
    }

    // 후속 연락 대기에서 넘어온 경우, 원래 일지의 후속 일정을 완료 처리
    if (completeEventId) {
      await completeEventAction(completeEventId, '후속 연락 완료 · 새 일지 작성')
    }

    if (res.warning) {
      setBusy(false)
      setSaved({ id: res.id, warning: res.warning })
      return
    }

    router.push(`/logs/${res.id}`)
    router.refresh()
  }

  if (saved) {
    return (
      <div className="space-y-4">
        <FormMessage warning={saved.warning} />
        <p className="text-sm text-slate-600">일지는 저장되었습니다.</p>
        <Link href={`/logs/${saved.id}`} className="btn btn-primary w-full">
          저장한 일지 보기
        </Link>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <Field label="발생 일시" required>
          <input
            className="input"
            type="datetime-local"
            value={v.occurred_at}
            onChange={(e) => set('occurred_at', e.target.value)}
            required
          />
        </Field>
        <Field label="수신·발신">
          <div className="grid grid-cols-2 gap-2">
            {DIRECTIONS.map((d) => (
              <Pill key={d} active={v.direction === d} onClick={() => set('direction', d)} className="px-2">
                {d}
              </Pill>
            ))}
          </div>
        </Field>
      </div>

      <Field label="채널" required>
        <div className="flex flex-wrap gap-2">
          {CHANNELS.map((c) => (
            <Pill key={c} active={v.channel === c} onClick={() => set('channel', c)} className="px-3.5">
              {c}
            </Pill>
          ))}
        </div>
      </Field>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="이름">
          <input
            className="input"
            value={v.contact_name}
            onChange={(e) => set('contact_name', e.target.value)}
            placeholder="예: 박○○"
            autoComplete="off"
          />
        </Field>
        <Field label="연락처" hint="목록에서는 가운데 자리가 가려져 표시됩니다.">
          <input
            className="input"
            type="tel"
            inputMode="tel"
            value={v.contact_phone}
            onChange={(e) => set('contact_phone', e.target.value)}
            placeholder="010-0000-0000"
            autoComplete="off"
          />
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="분류" required>
          <select className="input" value={v.category} onChange={(e) => set('category', e.target.value as Category)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
        <Field label="처리 상태">
          <select className="input" value={v.status} onChange={(e) => set('status', e.target.value as LogStatus)}>
            {LOG_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="내용" required>
        <textarea
          className="input min-h-[120px]"
          rows={5}
          value={v.content}
          onChange={(e) => set('content', e.target.value)}
          placeholder="누가, 무엇을, 어떻게 요청했는지 적어 주세요. (예: ○○리 주민이 포획틀 설치 문의. 3마리 목격, 내일 오전 방문 요청)"
          required
        />
      </Field>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="담당자">
          <select className="input" value={v.assignee_id} onChange={(e) => set('assignee_id', e.target.value)}>
            <option value="">지정 안 함</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.active ? '' : ' (비활성)'}
              </option>
            ))}
          </select>
        </Field>
        <Field label="연결 TNR 건 (선택)">
          <select className="input" value={v.case_id} onChange={(e) => set('case_id', e.target.value)}>
            <option value="">연결 안 함</option>
            {cases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.case_no} · {c.site_name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {/* ---------- 후속 일정 ---------- */}
      <div className={`rounded-2xl border p-4 transition ${v.follow_up ? 'border-amber-300 bg-amber-50/60' : 'border-slate-200 bg-slate-50/50'}`}>
        <label className="flex min-h-[32px] cursor-pointer items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Icon name="clock" className="h-[18px] w-[18px] text-amber-600" />
            후속 일정 잡기
          </span>
          <span className="relative inline-flex shrink-0 items-center">
            <input
              type="checkbox"
              className="peer sr-only"
              checked={v.follow_up}
              onChange={(e) => toggleFollowUp(e.target.checked)}
            />
            <span className="h-7 w-12 rounded-full bg-slate-300 transition peer-checked:bg-emerald-600 peer-focus-visible:ring-4 peer-focus-visible:ring-emerald-500/20" />
            <span className="pointer-events-none absolute left-0.5 top-0.5 h-6 w-6 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
          </span>
        </label>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          켜면 캘린더와 대시보드에 ‘후속 연락’ 일정이 자동으로 생깁니다.
        </p>

        {v.follow_up && (
          <div className="mt-3 grid grid-cols-1 gap-3 border-t border-amber-200/70 pt-3 sm:grid-cols-2">
            <Field label="후속 일시" required>
              <input
                className="input"
                type="datetime-local"
                value={v.follow_up_at}
                onChange={(e) => set('follow_up_at', e.target.value)}
              />
            </Field>
            <Field label="후속 담당자">
              <select
                className="input"
                value={v.follow_up_assignee_id}
                onChange={(e) => set('follow_up_assignee_id', e.target.value)}
              >
                <option value="">담당자와 동일</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.active ? '' : ' (비활성)'}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        )}
      </div>

      <FormMessage error={error} />
      {completeEventId && mode === 'create' && (
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-sm leading-relaxed text-sky-900">
          저장하면 원래 일지의 후속 일정이 <b>완료</b> 처리되고 원래 일지는 <b>완료</b> 상태가 됩니다.
        </div>
      )}

      <div className="flex gap-2 pt-1">
        <Link href={cancelHref} className="btn btn-secondary flex-1">
          취소
        </Link>
        <button type="submit" disabled={busy} className="btn btn-primary flex-[2]">
          {busy ? '저장 중…' : mode === 'create' ? '일지 저장' : '수정 저장'}
        </button>
      </div>
    </form>
  )
}
