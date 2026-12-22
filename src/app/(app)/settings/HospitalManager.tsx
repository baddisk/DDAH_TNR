'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { FormMessage, Sheet } from '@/components/Sheet'
import { Icon } from '@/components/Icons'
import { Badge, Field } from '@/components/ui'
import { deleteHospitalAction, saveHospitalAction, type HospitalInput } from '@/lib/actions/settings'
import type { Hospital } from '@/lib/types'

export function HospitalManager({ hospitals }: { hospitals: Hospital[] }) {
  const router = useRouter()
  const [editing, setEditing] = useState<Hospital | 'new' | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleDelete(h: Hospital) {
    const ok = window.confirm(
      `‘${h.name}’ 병원을 목록에서 삭제할까요?\n이미 저장된 TNR 건의 병원 기록은 그대로 남고, 새 이송 기록에서만 선택할 수 없게 됩니다.`,
    )
    if (!ok) return
    setDeletingId(h.id)
    setError(null)
    const res = await deleteHospitalAction(h.id)
    setDeletingId(null)
    if (!res.ok) {
      setError(res.error)
      return
    }
    router.refresh()
  }

  return (
    <div className="space-y-3">
      {hospitals.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-3.5 py-4 text-center text-sm text-slate-500">
          등록된 병원이 없습니다. TNR 건의 ‘병원 이송 완료’를 기록하려면 병원을 먼저 등록하세요.
        </p>
      ) : (
        <ul className="space-y-2.5">
          {hospitals.map((h) => (
            <li
              key={h.id}
              className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-slate-200 px-3.5 py-3"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-slate-900">{h.name}</p>
                  <Badge
                    className={
                      h.default_keep_trap
                        ? 'bg-violet-50 text-violet-700 ring-violet-200'
                        : 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                    }
                  >
                    기본: {h.default_keep_trap ? '포획틀 병원 보관' : '포획틀 센터 회수'}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {h.phone ? (
                    <a href={`tel:${h.phone.replace(/[^\d+]/g, '')}`} className="font-semibold text-emerald-700 underline underline-offset-2">
                      {h.phone}
                    </a>
                  ) : (
                    '전화번호 없음'
                  )}
                </p>
                {h.memo && <p className="mt-1 text-xs leading-relaxed text-slate-600">{h.memo}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditing(h)}
                  className="btn btn-secondary btn-sm !min-h-[40px]"
                  aria-label={`${h.name} 수정`}
                >
                  <Icon name="edit" className="h-4 w-4" />
                  수정
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(h)}
                  disabled={deletingId === h.id}
                  className="btn btn-danger btn-sm !min-h-[40px]"
                  aria-label={`${h.name} 삭제`}
                >
                  <Icon name="trash" className="h-4 w-4" />
                  {deletingId === h.id ? '삭제 중…' : '삭제'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <FormMessage error={error} />

      <button type="button" onClick={() => setEditing('new')} className="btn btn-secondary w-full sm:w-auto">
        <Icon name="plus" className="h-4 w-4" />
        병원 추가
      </button>

      <Sheet
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' || editing === null ? '병원 추가' : `병원 수정 · ${editing.name}`}
      >
        {editing !== null && (
          <HospitalForm
            key={editing === 'new' ? 'new' : editing.id}
            initial={
              editing === 'new'
                ? { name: '', phone: '', default_keep_trap: false, memo: '' }
                : {
                    name: editing.name,
                    phone: editing.phone ?? '',
                    default_keep_trap: editing.default_keep_trap,
                    memo: editing.memo ?? '',
                  }
            }
            hospitalId={editing === 'new' ? null : editing.id}
            onDone={() => {
              setEditing(null)
              router.refresh()
            }}
            onCancel={() => setEditing(null)}
          />
        )}
      </Sheet>
    </div>
  )
}

function HospitalForm({
  initial,
  hospitalId,
  onDone,
  onCancel,
}: {
  initial: HospitalInput
  hospitalId: string | null
  onDone: () => void
  onCancel: () => void
}) {
  const [v, setV] = useState<HospitalInput>(initial)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function set<K extends keyof HospitalInput>(key: K, value: HospitalInput[K]) {
    setV((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!v.name.trim()) {
      setError('병원 이름을 입력하세요.')
      return
    }
    setBusy(true)
    const res = await saveHospitalAction(hospitalId, v)
    setBusy(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    onDone()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Field label="병원 이름" required>
        <input
          className="input"
          value={v.name}
          onChange={(e) => set('name', e.target.value)}
          placeholder="예: ○○동물병원"
          maxLength={60}
        />
      </Field>
      <Field label="전화번호 (선택)">
        <input
          className="input"
          type="tel"
          inputMode="tel"
          value={v.phone}
          onChange={(e) => set('phone', e.target.value)}
          placeholder="예: 032-000-0000"
          maxLength={30}
        />
      </Field>
      <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
          checked={v.default_keep_trap}
          onChange={(e) => set('default_keep_trap', e.target.checked)}
        />
        <span className="text-sm">
          <span className="block font-bold text-slate-800">기본적으로 포획틀을 병원에 보관</span>
          <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">
            체크하면 ‘병원 이송 완료’ 기록 시 포획틀을 병원에 두는 것으로 기본 선택됩니다. (기록 화면에서 매번 바꿀 수
            있습니다)
          </span>
        </span>
      </label>
      <Field label="메모 (선택)" hint="진료 시간, 담당 수의사, 이송 시 주의사항 등을 적어 두세요.">
        <textarea
          className="input"
          rows={2}
          value={v.memo}
          onChange={(e) => set('memo', e.target.value)}
          placeholder="예: 평일 10~19시, 수술은 오전 접수"
        />
      </Field>
      <FormMessage error={error} />
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} disabled={busy} className="btn btn-secondary flex-1">
          취소
        </button>
        <button type="submit" disabled={busy} className="btn btn-primary flex-[2]">
          {busy ? '저장 중…' : hospitalId ? '수정 저장' : '병원 추가'}
        </button>
      </div>
    </form>
  )
}
