'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Sheet } from './Sheet'
import { TrapForm, EMPTY_TRAP_VALUES } from './TrapForm'
import { Icon } from './Icons'
import { createTrapAction, type TrapInput } from '@/lib/actions/traps'

export function TrapCreateButton({ className = 'btn btn-primary' }: { className?: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState(false)

  async function handleCreate(input: TrapInput): Promise<string | null> {
    const res = await createTrapAction(input)
    if (!res.ok) return res.error
    setDone(true)
    setOpen(false)
    router.refresh()
    return null
  }

  return (
    <>
      <button type="button" onClick={() => { setDone(false); setOpen(true) }} className={className}>
        <Icon name="plus" className="h-4 w-4" />
        포획틀 등록
      </button>
      {done && (
        <span role="status" className="sr-only">
          포획틀이 등록되었습니다.
        </span>
      )}
      <Sheet open={open} onClose={() => setOpen(false)} title="새 포획틀 등록">
        <TrapForm
          initial={EMPTY_TRAP_VALUES}
          submitLabel="포획틀 등록"
          onSubmit={handleCreate}
          onCancel={() => setOpen(false)}
          showLocation
        />
      </Sheet>
    </>
  )
}
