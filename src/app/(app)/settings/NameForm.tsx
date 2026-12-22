'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { FormMessage } from '@/components/Sheet'
import { updateMyNameAction } from '@/lib/actions/auth'
import { Field } from '@/components/ui'

export function NameForm({ initialName }: { initialName: string }) {
  const router = useRouter()
  const [name, setName] = useState(initialName)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ok, setOk] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setOk(null)
    if (!name.trim()) {
      setError('이름을 입력하세요.')
      return
    }
    setBusy(true)
    const res = await updateMyNameAction(name)
    setBusy(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setOk('이름을 저장했습니다. 상단에 표시되는 이름도 바뀝니다.')
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Field label="표시 이름" hint="일지·TNR 건의 담당자 이름으로 표시됩니다.">
        <input
          className="input"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setOk(null)
          }}
          maxLength={30}
          placeholder="예: 김하늘"
        />
      </Field>
      <FormMessage error={error} ok={ok} />
      <button type="submit" disabled={busy} className="btn btn-primary w-full sm:w-auto">
        {busy ? '저장 중…' : '이름 저장'}
      </button>
    </form>
  )
}
