'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { FormMessage, Sheet } from '@/components/Sheet'
import { Icon } from '@/components/Icons'
import { Field } from '@/components/ui'
import { deleteLogAction, setLogStatusAction, createFollowUpAction } from '@/lib/actions/logs'
import { fromKstInput } from '@/lib/format'
import { LOG_STATUSES, type LogStatus } from '@/lib/types'

export function LogDetailActions({
  logId,
  status,
  hasPendingFollowUp,
  defaultFollowUpAt,
  defaultAssigneeId,
  profiles,
  backHref,
}: {
  logId: string
  status: LogStatus
  hasPendingFollowUp: boolean
  defaultFollowUpAt: string
  defaultAssigneeId: string
  profiles: { id: string; name: string; active: boolean }[]
  backHref: string
}) {
  const router = useRouter()
  const [busyStatus, setBusyStatus] = useState<LogStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [okMsg, setOkMsg] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const [sheetOpen, setSheetOpen] = useState(false)
  const [followUpAt, setFollowUpAt] = useState(defaultFollowUpAt)
  const [assigneeId, setAssigneeId] = useState(defaultAssigneeId)
  const [fuBusy, setFuBusy] = useState(false)
  const [fuError, setFuError] = useState<string | null>(null)

  async function changeStatus(next: LogStatus) {
    if (next === status) return
    setBusyStatus(next)
    setError(null)
    setOkMsg(null)
    const res = await setLogStatusAction(logId, next)
    setBusyStatus(null)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setOkMsg(
      next === '완료'
        ? '완료로 바꿨습니다. 예정된 후속 연락 일정도 함께 완료 처리됩니다.'
        : `상태를 ‘${next}’(으)로 바꿨습니다.`,
    )
    router.refresh()
  }

  async function handleDelete() {
    if (!window.confirm('이 일지를 삭제할까요? 삭제한 일지는 목록에서 사라집니다. (예정된 후속 일정은 취소됩니다)')) {
      return
    }
    setDeleting(true)
    setError(null)
    const res = await deleteLogAction(logId)
    if (!res.ok) {
      setDeleting(false)
      setError(res.error)
      return
    }
    router.push(backHref)
    router.refresh()
  }

  function openFollowUpSheet() {
    setFuError(null)
    setSheetOpen(true)
  }

  async function handleFollowUpSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFuError(null)
    const iso = fromKstInput(followUpAt)
    if (!iso) {
      setFuError('후속 일정 일시를 입력하세요.')
      return
    }
    setFuBusy(true)
    const res = await createFollowUpAction(logId, iso, assigneeId || null)
    setFuBusy(false)
    if (!res.ok) {
      setFuError(res.error)
      return
    }
    setSheetOpen(false)
    router.refresh()
  }

  const activePeople = profiles.filter((p) => p.active || p.id === assigneeId)

  return (
    <div className="space-y-3">
      <div>
        <p className="label">처리 상태 변경</p>
        <div className="flex flex-wrap gap-2">
          {LOG_STATUSES.map((s) => {
            const current = s === status
            return (
              <button
                key={s}
                type="button"
                disabled={busyStatus !== null}
                onClick={() => changeStatus(s)}
                aria-pressed={current}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-4 text-sm font-bold transition disabled:opacity-70 ${
                  current
                    ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {current && <Icon name="check" className="h-4 w-4" />}
                {busyStatus === s ? '변경 중…' : s}
              </button>
            )
          })}
        </div>
        {!hasPendingFollowUp && status !== '완료' && (
          <p className="mt-1.5 text-xs text-slate-500">완료로 바꾸면 예정된 후속 연락 일정도 함께 완료됩니다.</p>
        )}
      </div>

      <FormMessage error={error} ok={okMsg} />

      <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
        {!hasPendingFollowUp && (
          <button type="button" onClick={openFollowUpSheet} className="btn btn-secondary btn-sm">
            <Icon name="clock" className="h-4 w-4" />
            후속 일정 잡기
          </button>
        )}
        <button
          type="button"
          onClick={handleDelete}
          disabled={deleting}
          className="btn btn-danger btn-sm"
        >
          <Icon name="trash" className="h-4 w-4" />
          {deleting ? '삭제 중…' : '일지 삭제'}
        </button>
      </div>

      <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="후속 일정 잡기">
        <form onSubmit={handleFollowUpSubmit} className="space-y-4">
          <p className="text-sm leading-relaxed text-slate-600">
            후속 연락 일정을 만들면 캘린더와 대시보드에 표시되고, 이 일지와 연결됩니다. 처리하면 새 일지를 작성할 수
            있습니다.
          </p>
          <Field label="후속 일시" required>
            <input
              className="input"
              type="datetime-local"
              value={followUpAt}
              onChange={(e) => setFollowUpAt(e.target.value)}
              required
            />
          </Field>
          <Field label="담당자">
            <select className="input" value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)}>
              <option value="">지정 안 함</option>
              {activePeople.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.active ? '' : ' (비활성)'}
                </option>
              ))}
            </select>
          </Field>
          <FormMessage error={fuError} />
          <div className="flex gap-2">
            <button type="button" onClick={() => setSheetOpen(false)} className="btn btn-secondary flex-1">
              취소
            </button>
            <button type="submit" disabled={fuBusy} className="btn btn-primary flex-1">
              {fuBusy ? '저장 중…' : '일정 만들기'}
            </button>
          </div>
        </form>
      </Sheet>
    </div>
  )
}
