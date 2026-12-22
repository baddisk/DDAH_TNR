'use client'

import { useState } from 'react'
import { FormMessage } from './Sheet'
import { Field } from './ui'
import type { TrapInput } from '@/lib/actions/traps'

export type TrapFormValues = {
  code: string
  alias: string
  spec: string
  purchased_on: string
  memo: string
  location: string
}

export const EMPTY_TRAP_VALUES: TrapFormValues = {
  code: '',
  alias: '',
  spec: '',
  purchased_on: '',
  memo: '',
  location: '창고',
}

export function TrapForm({
  initial,
  submitLabel = '저장',
  onSubmit,
  onCancel,
  showLocation = false,
  codeHint,
}: {
  initial: TrapFormValues
  submitLabel?: string
  onSubmit: (input: TrapInput) => Promise<string | null>
  onCancel: () => void
  showLocation?: boolean
  codeHint?: string
}) {
  const [v, setV] = useState<TrapFormValues>(initial)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function set<K extends keyof TrapFormValues>(key: K, value: TrapFormValues[K]) {
    setV((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!v.code.trim()) {
      setError('관리번호(코드)를 입력하세요. 예: T-07')
      return
    }
    setBusy(true)
    const err = await onSubmit({
      code: v.code.trim(),
      alias: v.alias.trim(),
      spec: v.spec.trim(),
      purchased_on: v.purchased_on,
      memo: v.memo.trim(),
      location: v.location.trim() || '창고',
    })
    if (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="관리번호" required hint={codeHint ?? '포획틀에 붙인 번호나 스티커 이름 (중복 불가)'}>
          <input
            className="input"
            value={v.code}
            onChange={(e) => set('code', e.target.value)}
            placeholder="예: T-07"
            maxLength={30}
          />
        </Field>
        <Field label="별칭 (선택)">
          <input
            className="input"
            value={v.alias}
            onChange={(e) => set('alias', e.target.value)}
            placeholder="예: 큰 틀, 병원용"
            maxLength={40}
          />
        </Field>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="규격·모델 (선택)">
          <input
            className="input"
            value={v.spec}
            onChange={(e) => set('spec', e.target.value)}
            placeholder="예: 60×30×30 접이식"
            maxLength={60}
          />
        </Field>
        <Field label="구매일 (선택)">
          <input
            className="input"
            type="date"
            value={v.purchased_on}
            onChange={(e) => set('purchased_on', e.target.value)}
          />
        </Field>
      </div>

      {showLocation && (
        <Field label="보관 위치" hint="보통 ‘창고’로 두면 됩니다.">
          <input
            className="input"
            value={v.location}
            onChange={(e) => set('location', e.target.value)}
            placeholder="창고"
            maxLength={40}
          />
        </Field>
      )}

      <Field label="메모 (선택)">
        <textarea
          className="input"
          rows={2}
          value={v.memo}
          onChange={(e) => set('memo', e.target.value)}
          placeholder="예: 손잡이 고장, 잠금장치 뻑뻑함"
        />
      </Field>

      <FormMessage error={error} />

      <div className="flex gap-2">
        <button type="button" onClick={onCancel} disabled={busy} className="btn btn-secondary flex-1">
          취소
        </button>
        <button type="submit" disabled={busy} className="btn btn-primary flex-[2]">
          {busy ? '저장 중…' : submitLabel}
        </button>
      </div>
    </form>
  )
}
