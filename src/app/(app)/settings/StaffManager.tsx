'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { FormMessage, Sheet } from '@/components/Sheet'
import { Icon } from '@/components/Icons'
import { Avatar, Badge, Field } from '@/components/ui'
import {
  addStaffAction,
  setStaffActiveAction,
  setStaffRoleAction,
  type NewStaffInput,
} from '@/lib/actions/settings'
import type { Profile, Role } from '@/lib/types'

export function StaffManager({
  staff,
  currentUserId,
  serviceRoleConfigured,
}: {
  staff: Profile[]
  currentUserId: string
  serviceRoleConfigured: boolean
}) {
  const [addOpen, setAddOpen] = useState(false)
  const [ok, setOk] = useState<string | null>(null)

  return (
    <div className="space-y-4">
      <FormMessage ok={ok} />

      <ul className="divide-y divide-slate-100">
        {staff.map((p) => (
          <StaffRow
            key={p.id}
            person={p}
            isSelf={p.id === currentUserId}
            onMessage={(msg) => setOk(msg)}
          />
        ))}
      </ul>

      <div className="border-t border-slate-100 pt-4">
        {serviceRoleConfigured ? (
          <button type="button" onClick={() => setAddOpen(true)} className="btn btn-secondary w-full sm:w-auto">
            <Icon name="plus" className="h-4 w-4" />
            직원 계정 추가
          </button>
        ) : (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm leading-relaxed text-amber-900">
            <p className="font-bold">앱에서 새 직원 계정을 추가하려면 관리자 설정이 필요합니다.</p>
            <p className="mt-1 text-xs leading-relaxed text-amber-800">
              <code className="rounded bg-amber-100 px-1 py-0.5">SUPABASE_SERVICE_ROLE_KEY</code> 환경변수가 설정되어
              있지 않습니다. 지금은 Supabase 대시보드 &gt; Authentication &gt; Users &gt; Add user 로 계정을 만든 뒤,
              이 목록에서 권한을 바꿀 수 있습니다. (또는 환경변수를 추가한 뒤 다시 배포하세요)
            </p>
          </div>
        )}
        <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
          새 계정으로 로그인하면 이 목록에 자동으로 나타납니다. 첫 번째로 만든 계정은 자동으로 관리자가 됩니다.
        </p>
      </div>

      <Sheet open={addOpen} onClose={() => setAddOpen(false)} title="직원 계정 추가">
        {addOpen && (
          <AddStaffForm
            onCancel={() => setAddOpen(false)}
            onDone={(email) => {
              setAddOpen(false)
              setOk(`${email} 계정을 추가했습니다.`)
            }}
          />
        )}
      </Sheet>
    </div>
  )
}

function StaffRow({
  person,
  isSelf,
  onMessage,
}: {
  person: Profile
  isSelf: boolean
  onMessage: (msg: string | null) => void
}) {
  const router = useRouter()
  const [busy, setBusy] = useState<'role' | 'active' | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function changeRole(role: Role) {
    if (role === person.role) return
    setError(null)
    onMessage(null)
    setBusy('role')
    const res = await setStaffRoleAction(person.id, role)
    setBusy(null)
    if (!res.ok) {
      setError(res.error)
      return
    }
    onMessage(`${person.name}님의 권한을 ‘${role === 'admin' ? '관리자' : '직원'}’로 바꿨습니다.`)
    router.refresh()
  }

  async function toggleActive() {
    const next = !person.active
    if (!next) {
      const okConfirm = window.confirm(
        `${person.name}님의 계정을 비활성화할까요?\n비활성화된 계정은 로그인해도 사용할 수 없으며, 담당자 목록에도 표시되지 않습니다.`,
      )
      if (!okConfirm) return
    }
    setError(null)
    onMessage(null)
    setBusy('active')
    const res = await setStaffActiveAction(person.id, next)
    setBusy(null)
    if (!res.ok) {
      setError(res.error)
      return
    }
    onMessage(`${person.name}님의 계정을 ${next ? '다시 활성화' : '비활성화'}했습니다.`)
    router.refresh()
  }

  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={person.name} className={`h-9 w-9 text-sm ${person.active ? '' : 'opacity-40'}`} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <p className={`truncate text-sm font-bold ${person.active ? 'text-slate-900' : 'text-slate-400 line-through'}`}>
                {person.name}
              </p>
              {isSelf && <Badge className="bg-emerald-50 text-emerald-700 ring-emerald-200">나</Badge>}
              <Badge
                className={
                  person.role === 'admin'
                    ? 'bg-violet-50 text-violet-700 ring-violet-200'
                    : 'bg-slate-100 text-slate-600 ring-slate-200'
                }
              >
                {person.role === 'admin' ? '관리자' : '직원'}
              </Badge>
              {!person.active && <Badge className="bg-rose-50 text-rose-700 ring-rose-200">비활성</Badge>}
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-500">{person.email || '이메일 없음'}</p>
          </div>
        </div>

        {isSelf ? (
          <p className="text-xs text-slate-400">본인 계정의 권한·활성 상태는 바꿀 수 없습니다.</p>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="sr-only" htmlFor={`role-${person.id}`}>
              {person.name} 권한
            </label>
            <select
              id={`role-${person.id}`}
              className="input !min-h-[40px] !w-auto !py-1.5 text-sm"
              value={person.role}
              disabled={busy !== null}
              onChange={(e) => changeRole(e.target.value as Role)}
            >
              <option value="staff">직원</option>
              <option value="admin">관리자</option>
            </select>
            <button
              type="button"
              onClick={toggleActive}
              disabled={busy !== null}
              className={`btn btn-sm !min-h-[40px] ${person.active ? 'btn-secondary' : 'btn-primary'}`}
            >
              {busy === 'active' ? '처리 중…' : person.active ? '비활성화' : '다시 활성화'}
            </button>
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-rose-600">
          {error}
        </p>
      )}
    </li>
  )
}

function AddStaffForm({
  onCancel,
  onDone,
}: {
  onCancel: () => void
  onDone: (email: string) => void
}) {
  const router = useRouter()
  const [v, setV] = useState<NewStaffInput>({ email: '', name: '', role: 'staff', password: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function set<K extends keyof NewStaffInput>(key: K, value: NewStaffInput[K]) {
    setV((prev) => ({ ...prev, [key]: value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    const res = await addStaffAction(v)
    setBusy(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    router.refresh()
    onDone(v.email.trim().toLowerCase())
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="text-sm leading-relaxed text-slate-600">
        계정을 만들면 바로 로그인할 수 있습니다. 초기 비밀번호를 직원에게 전달하고, 첫 로그인 후 ‘비밀번호 찾기’로
        바꾸도록 안내해 주세요.
      </p>
      <Field label="이메일" required>
        <input
          className="input"
          type="email"
          inputMode="email"
          autoComplete="off"
          value={v.email}
          onChange={(e) => set('email', e.target.value)}
          placeholder="staff@example.com"
        />
      </Field>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="이름" required>
          <input
            className="input"
            value={v.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder="예: 김하늘"
            maxLength={30}
          />
        </Field>
        <Field label="권한" required>
          <select className="input" value={v.role} onChange={(e) => set('role', e.target.value as Role)}>
            <option value="staff">직원</option>
            <option value="admin">관리자</option>
          </select>
        </Field>
      </div>
      <Field label="초기 비밀번호" required hint="6자 이상">
        <input
          className="input"
          type="text"
          autoComplete="new-password"
          value={v.password}
          onChange={(e) => set('password', e.target.value)}
          placeholder="6자 이상"
        />
      </Field>
      <FormMessage error={error} />
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} disabled={busy} className="btn btn-secondary flex-1">
          취소
        </button>
        <button type="submit" disabled={busy} className="btn btn-primary flex-[2]">
          {busy ? '만드는 중…' : '계정 만들기'}
        </button>
      </div>
    </form>
  )
}
