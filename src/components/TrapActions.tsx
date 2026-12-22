'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Sheet, FormMessage } from './Sheet'
import { TrapForm, type TrapFormValues } from './TrapForm'
import { Icon } from './Icons'
import { Field, InfoRow } from './ui'
import {
  changeTrapStatusAction,
  deleteTrapAction,
  finishCleaningAction,
  updateTrapInfoAction,
  type TrapInput,
} from '@/lib/actions/traps'
import type { Trap, TrapStatus } from '@/lib/types'

function allowedTargets(trap: Trap): { value: TrapStatus; label: string; hint: string; danger?: boolean }[] {
  const out: { value: TrapStatus; label: string; hint: string; danger?: boolean }[] = []
  const s = trap.status
  if ((s === '사용 가능' || s === '세척 중') && !trap.current_case_id) {
    out.push({ value: '수리 필요', label: '수리 필요', hint: '파손·고장으로 당분간 사용할 수 없을 때' })
  }
  if (s !== '분실' && s !== '폐기') {
    out.push({ value: '분실', label: '분실', hint: '소재를 알 수 없을 때 (연결된 예정 일정 취소)' })
    out.push({ value: '폐기', label: '폐기', hint: '더 이상 사용하지 않을 때 (연결된 예정 일정 취소)', danger: true })
  }
  if (s === '분실' || s === '폐기') {
    out.push({ value: '사용 가능', label: '사용 가능 (재고 복귀)', hint: '다시 사용할 수 있게 되었을 때' })
  }
  return out
}

export function TrapActions({ trap, isAdmin }: { trap: Trap; isAdmin: boolean }) {
  const router = useRouter()
  const [cleaningMemo, setCleaningMemo] = useState('')
  const [cleaningBusy, setCleaningBusy] = useState(false)
  const [cleaningError, setCleaningError] = useState<string | null>(null)
  const [cleaningOk, setCleaningOk] = useState(false)

  const targets = isAdmin ? allowedTargets(trap) : []
  const [target, setTarget] = useState<TrapStatus | ''>(targets[0]?.value ?? '')
  const [statusMemo, setStatusMemo] = useState('')
  const [statusBusy, setStatusBusy] = useState(false)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [statusOk, setStatusOk] = useState<string | null>(null)

  const [editOpen, setEditOpen] = useState(false)
  const [deleteBusy, setDeleteBusy] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  // 상태가 바뀐 뒤 이전 선택값이 목록에 없으면 첫 번째 항목으로 대체
  const effectiveTarget: TrapStatus | '' = targets.some((t) => t.value === target)
    ? target
    : (targets[0]?.value ?? '')

  const canFinishCleaning = trap.status === '세척 중' || trap.status === '수리 필요'
  const isRepair = trap.status === '수리 필요'
  const canDelete = trap.status === '사용 가능' || trap.status === '폐기'

  async function handleFinishCleaning(e: React.FormEvent) {
    e.preventDefault()
    setCleaningBusy(true)
    setCleaningError(null)
    setCleaningOk(false)
    const res = await finishCleaningAction(trap.id, cleaningMemo)
    setCleaningBusy(false)
    if (!res.ok) {
      setCleaningError(res.error)
      return
    }
    setCleaningMemo('')
    setCleaningOk(true)
    router.refresh()
  }

  async function handleStatusChange(e: React.FormEvent) {
    e.preventDefault()
    if (!effectiveTarget) return
    setStatusError(null)
    setStatusOk(null)
    if (effectiveTarget === '분실' || effectiveTarget === '폐기') {
      const ok = window.confirm(
        `포획틀을 ‘${effectiveTarget}’ 상태로 바꿀까요?\n연결된 배정이 종료되고 예정된 점검·회수·세척 일정이 취소됩니다.`,
      )
      if (!ok) return
    }
    setStatusBusy(true)
    const res = await changeTrapStatusAction(trap.id, effectiveTarget, statusMemo)
    setStatusBusy(false)
    if (!res.ok) {
      setStatusError(res.error)
      return
    }
    setStatusMemo('')
    setStatusOk(`‘${effectiveTarget}’ 상태로 변경했습니다.`)
    router.refresh()
  }

  async function handleEdit(input: TrapInput): Promise<string | null> {
    const res = await updateTrapInfoAction(trap.id, input)
    if (!res.ok) return res.error
    setEditOpen(false)
    router.refresh()
    return null
  }

  async function handleDelete() {
    const ok = window.confirm(
      `포획틀 ${trap.code}을(를) 삭제할까요?\n삭제한 포획틀은 목록에서 사라지며 되돌릴 수 없습니다. (이력은 보관됩니다)`,
    )
    if (!ok) return
    setDeleteBusy(true)
    setDeleteError(null)
    const res = await deleteTrapAction(trap.id)
    if (!res.ok) {
      setDeleteBusy(false)
      setDeleteError(res.error)
      return
    }
    router.push('/traps')
    router.refresh()
  }

  const initialEdit: TrapFormValues = {
    code: trap.code,
    alias: trap.alias ?? '',
    spec: trap.spec ?? '',
    purchased_on: trap.purchased_on ?? '',
    memo: trap.memo ?? '',
    location: trap.current_location ?? '창고',
  }

  return (
    <div className="space-y-5">
      {/* ---------- 세척·수리 완료 ---------- */}
      {canFinishCleaning && (
        <section className="card overflow-hidden border-cyan-200">
          <div className="border-b border-cyan-100 bg-cyan-50/70 px-4 py-3.5 sm:px-5">
            <h2 className="flex items-center gap-2 text-[15px] font-bold text-cyan-900">
              <Icon name="check" className="h-[18px] w-[18px]" />
              {isRepair ? '수리 완료 처리' : '세척·소독 완료 처리'}
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-cyan-800">
              완료 처리하면 포획틀이 <b>‘사용 가능’</b> 상태가 되고 보관 위치가 ‘창고’로 바뀌며, 예정된 세척·소독 일정도 함께
              완료됩니다. 누구나 처리할 수 있습니다.
            </p>
          </div>
          <form onSubmit={handleFinishCleaning} className="space-y-3 p-4 sm:p-5">
            <Field label="메모 (선택)">
              <input
                className="input"
                value={cleaningMemo}
                onChange={(e) => setCleaningMemo(e.target.value)}
                placeholder={isRepair ? '예: 잠금장치 교체 완료' : '예: 세척·소독 후 창고 보관'}
              />
            </Field>
            <FormMessage error={cleaningError} ok={cleaningOk ? '사용 가능 상태로 변경했습니다.' : null} />
            <button type="submit" disabled={cleaningBusy} className="btn btn-primary w-full">
              <Icon name="check" className="h-4 w-4" />
              {cleaningBusy ? '처리 중…' : isRepair ? '수리 완료 (사용 가능으로)' : '세척·소독 완료 (사용 가능으로)'}
            </button>
          </form>
        </section>
      )}

      {/* ---------- 관리자: 상태 변경 ---------- */}
      {isAdmin ? (
        <section className="card overflow-hidden">
          <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5">
            <h2 className="text-[15px] font-bold text-slate-900">관리자 메뉴</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              상태 변경·정보 수정·삭제는 관리자만 할 수 있습니다. 설치·회수·세척은 TNR 건과 위 버튼으로 처리됩니다.
            </p>
          </div>
          <div className="space-y-4 p-4 sm:p-5">
            {targets.length > 0 ? (
              <form onSubmit={handleStatusChange} className="space-y-3">
                <Field label="상태 변경" hint={targets.find((t) => t.value === effectiveTarget)?.hint}>
                  <select
                    className="input"
                    value={effectiveTarget}
                    onChange={(e) => {
                      setTarget(e.target.value as TrapStatus)
                      setStatusOk(null)
                      setStatusError(null)
                    }}
                  >
                    {targets.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="메모 (선택)">
                  <input
                    className="input"
                    value={statusMemo}
                    onChange={(e) => setStatusMemo(e.target.value)}
                    placeholder="예: 현장에서 잠금장치 파손 발견"
                  />
                </Field>
                <FormMessage error={statusError} ok={statusOk} />
                <button
                  type="submit"
                  disabled={statusBusy || !effectiveTarget}
                  className={`btn w-full ${effectiveTarget === '폐기' || effectiveTarget === '분실' ? 'btn-danger' : 'btn-secondary'}`}
                >
                  {statusBusy ? '변경 중…' : `‘${effectiveTarget}’ 상태로 변경`}
                </button>
              </form>
            ) : (
              <p className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm leading-relaxed text-slate-600">
                현재 상태({trap.status})에서는 관리자 메뉴로 바꿀 수 있는 상태가 없습니다.
                {trap.current_case_id && ' TNR 건에 연결된 포획틀은 TNR 건 화면에서 처리하세요.'}
              </p>
            )}

            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
              <button type="button" onClick={() => setEditOpen(true)} className="btn btn-secondary btn-sm">
                <Icon name="edit" className="h-4 w-4" />
                정보 수정
              </button>
              {canDelete && (
                <button type="button" onClick={handleDelete} disabled={deleteBusy} className="btn btn-danger btn-sm">
                  <Icon name="trash" className="h-4 w-4" />
                  {deleteBusy ? '삭제 중…' : '포획틀 삭제'}
                </button>
              )}
            </div>
            {!canDelete && (
              <p className="text-xs leading-relaxed text-slate-400">
                {trap.current_case_id
                  ? 'TNR 건에 연결된 포획틀은 삭제할 수 없습니다.'
                  : '삭제는 ‘사용 가능’ 또는 ‘폐기’ 상태에서만 가능합니다.'}
              </p>
            )}
            <FormMessage error={deleteError} />
          </div>
        </section>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs leading-relaxed text-slate-500">
          포획틀 등록·상태 변경·정보 수정·삭제는 관리자만 할 수 있습니다. 세척·소독 완료와 회수 처리는 누구나 할 수
          있습니다.
        </div>
      )}

      <Sheet open={editOpen} onClose={() => setEditOpen(false)} title={`포획틀 정보 수정 · ${trap.code}`}>
        <TrapForm initial={initialEdit} submitLabel="수정 저장" onSubmit={handleEdit} onCancel={() => setEditOpen(false)} />
      </Sheet>
    </div>
  )
}

export function TrapInfoRows({ trap }: { trap: Trap }) {
  return (
    <>
      <InfoRow label="규격·모델">{trap.spec || <span className="text-slate-400">미입력</span>}</InfoRow>
      <InfoRow label="구매일">{trap.purchased_on || <span className="text-slate-400">미입력</span>}</InfoRow>
      {trap.memo && (
        <InfoRow label="메모">
          <span className="whitespace-pre-wrap font-normal text-slate-700">{trap.memo}</span>
        </InfoRow>
      )}
    </>
  )
}
