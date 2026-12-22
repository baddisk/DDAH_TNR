'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { FormMessage } from './Sheet'
import { Field } from './ui'
import { createCaseAction, updateCaseInfoAction, type CaseInput } from '@/lib/actions/tnr'
import { fromKstInput } from '@/lib/format'

export type CaseFormValues = {
  site_name: string
  address: string
  reporter_name: string
  reporter_phone: string
  cat_desc: string
  expected_count: string
  assignee_id: string
  planned_install_at: string // datetime-local (KST) 또는 ''
  notes: string
}

export const EMPTY_CASE_VALUES: CaseFormValues = {
  site_name: '',
  address: '',
  reporter_name: '',
  reporter_phone: '',
  cat_desc: '',
  expected_count: '',
  assignee_id: '',
  planned_install_at: '',
  notes: '',
}

export function CaseForm({
  mode,
  caseId,
  initial,
  profiles,
  defaultAssigneeId,
  cancelHref,
  plannedRequired = true,
  plannedHint,
  sourceLogId = null,
}: {
  mode: 'create' | 'edit'
  caseId?: string
  initial: CaseFormValues
  profiles: { id: string; name: string; active: boolean }[]
  defaultAssigneeId?: string
  cancelHref: string
  plannedRequired?: boolean
  plannedHint?: string
  sourceLogId?: string | null
}) {
  const router = useRouter()
  const [v, setV] = useState<CaseFormValues>({ ...initial, assignee_id: initial.assignee_id || defaultAssigneeId || '' })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const people = profiles.filter((p) => p.active || p.id === initial.assignee_id)

  function set<K extends keyof CaseFormValues>(key: K, value: CaseFormValues[K]) {
    setV((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (!v.site_name.trim()) {
      setError('현장명을 입력하세요. (예: ○○리 마을회관 앞)')
      return
    }
    let plannedIso = ''
    if (v.planned_install_at) {
      const iso = fromKstInput(v.planned_install_at)
      if (!iso) {
        setError('포획틀 설치 예정 일시를 다시 확인하세요.')
        return
      }
      plannedIso = iso
    } else if (plannedRequired) {
      setError('포획틀 설치 예정 일시를 입력하세요.')
      return
    }

    let expected: number | null = null
    if (v.expected_count.trim() !== '') {
      const n = Number(v.expected_count)
      if (!Number.isFinite(n) || n < 0 || n > 99 || !Number.isInteger(n)) {
        setError('예상 마릿수는 0~99 사이의 숫자로 입력하세요.')
        return
      }
      expected = n
    }

    const input: CaseInput = {
      site_name: v.site_name.trim(),
      address: v.address.trim(),
      reporter_name: v.reporter_name.trim(),
      reporter_phone: v.reporter_phone.trim(),
      cat_desc: v.cat_desc.trim(),
      expected_count: expected,
      assignee_id: v.assignee_id,
      planned_install_at: plannedIso,
      notes: v.notes.trim(),
      source_log_id: sourceLogId,
    }

    setBusy(true)
    if (mode === 'create' && !caseId) {
      const res = await createCaseAction(input)
      if (!res.ok) {
        setBusy(false)
        setError(res.error)
        return
      }
      router.push(`/tnr/${res.id}`)
      router.refresh()
      return
    }
    const res = await updateCaseInfoAction(caseId as string, input)
    if (!res.ok) {
      setBusy(false)
      setError(res.error)
      return
    }
    router.push(`/tnr/${caseId}`)
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Field label="현장명" required hint="동네 이름과 대략적인 위치를 함께 적으면 찾기 쉽습니다.">
        <input
          className="input"
          value={v.site_name}
          onChange={(e) => set('site_name', e.target.value)}
          placeholder="예: ○○리 마을회관 뒤편"
          maxLength={80}
          required
        />
      </Field>

      <Field label="주소·상세 위치">
        <input
          className="input"
          value={v.address}
          onChange={(e) => set('address', e.target.value)}
          placeholder="예: 인천 강화군 ○○면 ○○리 123-4"
          maxLength={200}
        />
      </Field>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="신고자·연락처 이름">
          <input
            className="input"
            value={v.reporter_name}
            onChange={(e) => set('reporter_name', e.target.value)}
            placeholder="예: 김○○ 주민"
            maxLength={60}
          />
        </Field>
        <Field label="신고자 연락처">
          <input
            className="input"
            type="tel"
            inputMode="tel"
            value={v.reporter_phone}
            onChange={(e) => set('reporter_phone', e.target.value)}
            placeholder="010-0000-0000"
            maxLength={30}
          />
        </Field>
      </div>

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
        <Field label="예상 마릿수 (선택)">
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min={0}
            max={99}
            value={v.expected_count}
            onChange={(e) => set('expected_count', e.target.value)}
            placeholder="예: 1"
          />
        </Field>
      </div>

      <Field label="고양이 특징 (선택)" hint="털색, 크기, 무늬, 성향 등을 적어 두면 포획·식별에 도움이 됩니다.">
        <textarea
          className="input"
          rows={2}
          value={v.cat_desc}
          onChange={(e) => set('cat_desc', e.target.value)}
          placeholder="예: 검은색 줄무늬, 성묘, 겁이 많음"
        />
      </Field>

      <Field
        label={plannedRequired ? '포획틀 설치 예정 일시' : '포획틀 설치 예정 일시 (변경 시에만)'}
        required={plannedRequired}
        hint={plannedHint ?? '저장하면 이 일시에 맞춰 캘린더에 ‘포획틀 설치’ 일정이 자동으로 잡힙니다.'}
      >
        <input
          className="input"
          type="datetime-local"
          value={v.planned_install_at}
          onChange={(e) => set('planned_install_at', e.target.value)}
        />
      </Field>

      <Field label="메모 (선택)">
        <textarea
          className="input"
          rows={3}
          value={v.notes}
          onChange={(e) => set('notes', e.target.value)}
          placeholder="예: 주민이 오전 9시 이후 방문 요청, 개가 많아 조심"
        />
      </Field>

      <FormMessage error={error} />

      <div className="flex gap-2 pt-1">
        <Link href={cancelHref} className="btn btn-secondary flex-1">
          취소
        </Link>
        <button type="submit" disabled={busy} className="btn btn-primary flex-[2]">
          {busy ? '저장 중…' : mode === 'create' ? 'TNR 건 등록' : '정보 수정 저장'}
        </button>
      </div>
    </form>
  )
}
