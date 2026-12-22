'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { FormMessage } from '@/components/Sheet'
import { Field } from '@/components/ui'
import { saveRulesAction, type RulesInput } from '@/lib/actions/settings'

function toForm(initial: RulesInput) {
  return {
    org_name: initial.org_name,
    first_check_hours: String(initial.first_check_hours),
    withdraw_days: String(initial.withdraw_days),
    release_after_surgery_days: String(initial.release_after_surgery_days),
    morning_summary_time: initial.morning_summary_time.slice(0, 5),
  }
}

export function RulesForm({ initial }: { initial: RulesInput }) {
  const router = useRouter()
  const [v, setV] = useState(() => toForm(initial))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)

  function set<K extends keyof typeof v>(key: K, value: string) {
    setV((prev) => ({ ...prev, [key]: value }))
    setOk(null)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setOk(null)

    const hours = Number(v.first_check_hours)
    const days = Number(v.withdraw_days)
    const releaseDays = Number(v.release_after_surgery_days)
    if (!Number.isInteger(hours) || hours < 1 || hours > 72) {
      setError('첫 점검 간격은 1~72 사이의 정수(시간)로 입력하세요.')
      return
    }
    if (!Number.isInteger(days) || days < 1 || days > 30) {
      setError('미포획 철수 기한은 1~30 사이의 정수(일)로 입력하세요.')
      return
    }
    if (!Number.isInteger(releaseDays) || releaseDays < 0 || releaseDays > 30) {
      setError('방사 대기 기간은 0~30 사이의 정수(일)로 입력하세요.')
      return
    }
    if (!v.morning_summary_time) {
      setError('아침 요약 시각을 입력하세요.')
      return
    }

    setBusy(true)
    const res = await saveRulesAction({
      org_name: v.org_name.trim(),
      first_check_hours: hours,
      withdraw_days: days,
      release_after_surgery_days: releaseDays,
      morning_summary_time: v.morning_summary_time,
    })
    setBusy(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setOk('기본 규칙을 저장했습니다. 이후 새로 잡히는 자동 일정부터 적용됩니다.')
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Field label="센터·보호소 이름" hint="아침 요약 메일 제목과 앱 곳곳에 표시됩니다.">
        <input
          className="input"
          value={v.org_name}
          onChange={(e) => set('org_name', e.target.value)}
          maxLength={40}
          placeholder="예: 강화군 길고양이 보호소"
        />
      </Field>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Field label="첫 점검 간격 (시간)" required hint="설치 후 첫 점검까지 (1~72)">
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min={1}
            max={72}
            value={v.first_check_hours}
            onChange={(e) => set('first_check_hours', e.target.value)}
          />
        </Field>
        <Field label="미포획 철수 기한 (일)" required hint="설치 후 철수 기준 (1~30)">
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min={1}
            max={30}
            value={v.withdraw_days}
            onChange={(e) => set('withdraw_days', e.target.value)}
          />
        </Field>
        <Field label="방사 대기 기간 (일)" required hint="수술 후 방사까지 (0~30)">
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min={0}
            max={30}
            value={v.release_after_surgery_days}
            onChange={(e) => set('release_after_surgery_days', e.target.value)}
          />
        </Field>
      </div>

      <Field label="아침 요약 시각" hint="Vercel Cron 은 UTC 기준으로 동작합니다. 기본 08:00 KST → UTC 23:00 (vercel.json).">
        <input
          className="input !w-auto"
          type="time"
          value={v.morning_summary_time}
          onChange={(e) => set('morning_summary_time', e.target.value)}
        />
      </Field>

      <FormMessage error={error} ok={ok} />
      <button type="submit" disabled={busy} className="btn btn-primary w-full sm:w-auto">
        {busy ? '저장 중…' : '기본 규칙 저장'}
      </button>
    </form>
  )
}
