'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Icon } from './Icons'
import { recoverTrapAction } from '@/lib/actions/tnr'

export function TrapRecoverButton({
  trapId,
  label = '포획틀 회수',
  className = 'btn btn-secondary btn-sm',
}: {
  trapId: string
  label?: string
  className?: string
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleClick() {
    if (
      !window.confirm(
        '포획틀을 회수 처리할까요?\n상태가 ‘세척 중’으로 바뀌고 세척·소독 일정이 생기며, 연결된 회수 일정은 완료됩니다.',
      )
    ) {
      return
    }
    setBusy(true)
    setError(null)
    const res = await recoverTrapAction(trapId)
    if (!res.ok) {
      setBusy(false)
      setError(res.error)
      return
    }
    router.refresh()
    setBusy(false)
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" onClick={handleClick} disabled={busy} className={className}>
        <Icon name="inbox" className="h-4 w-4" />
        {busy ? '처리 중…' : label}
      </button>
      {error && (
        <span role="alert" className="text-xs font-medium text-rose-600">
          {error}
        </span>
      )}
    </span>
  )
}
