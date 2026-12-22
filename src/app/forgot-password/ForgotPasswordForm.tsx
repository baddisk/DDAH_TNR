'use client'

import { useActionState } from 'react'
import { requestPasswordResetAction, type AuthFormState } from '@/lib/actions/auth'
import { FormMessage } from '@/components/Sheet'

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(requestPasswordResetAction, null)

  return (
    <form action={formAction} className="space-y-4">
      <label className="block">
        <span className="label">이메일</span>
        <input
          className="input"
          type="email"
          name="email"
          required
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          placeholder="name@example.com"
        />
      </label>
      <FormMessage error={state?.error} ok={state?.message} />
      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? '보내는 중…' : '재설정 링크 보내기'}
      </button>
      <p className="text-xs leading-relaxed text-slate-400">
        메일이 오지 않으면 스팸함을 확인하거나, 관리자에게 비밀번호 재설정을 요청하세요. (Supabase 무료 기본 메일은 시간당 발송
        횟수 제한이 있습니다)
      </p>
    </form>
  )
}
