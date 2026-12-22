'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { updatePasswordAction, type AuthFormState } from '@/lib/actions/auth'
import { FormMessage } from '@/components/Sheet'

export function ResetPasswordForm() {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(updatePasswordAction, null)

  return (
    <form action={formAction} className="space-y-4">
      <label className="block">
        <span className="label">새 비밀번호</span>
        <input className="input" type="password" name="password" required minLength={6} autoComplete="new-password" placeholder="6자 이상" />
      </label>
      <label className="block">
        <span className="label">새 비밀번호 확인</span>
        <input className="input" type="password" name="confirm" required minLength={6} autoComplete="new-password" placeholder="한 번 더 입력" />
      </label>
      <FormMessage error={state?.error} />
      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? '저장 중…' : '비밀번호 변경'}
      </button>
      <p className="text-center">
        <Link href="/forgot-password" className="text-xs font-semibold text-slate-500 hover:text-emerald-700">
          링크가 만료되었나요? 다시 받기
        </Link>
      </p>
    </form>
  )
}
