'use client'

import Link from 'next/link'
import { useActionState } from 'react'
import { signInAction, type AuthFormState } from '@/lib/actions/auth'
import { FormMessage } from '@/components/Sheet'

export function LoginForm({ notice }: { notice?: string }) {
  const [state, formAction, pending] = useActionState<AuthFormState, FormData>(signInAction, null)

  return (
    <div>
      <form action={formAction} className="space-y-4">
        {notice && !state?.error && <FormMessage warning={notice} />}
        <label className="block">
          <span className="label">이메일</span>
          <input
            className="input"
            type="email"
            name="email"
            required
            autoComplete="username"
            inputMode="email"
            autoCapitalize="none"
            placeholder="name@example.com"
          />
        </label>
        <label className="block">
          <span className="label">비밀번호</span>
          <input
            className="input"
            type="password"
            name="password"
            required
            autoComplete="current-password"
            placeholder="비밀번호"
          />
        </label>
        <FormMessage error={state?.error} />
        <button type="submit" disabled={pending} className="btn btn-primary btn-lg w-full">
          {pending ? '로그인 중…' : '로그인'}
        </button>
      </form>
      <div className="mt-1 text-center">
        <Link
          href="/forgot-password"
          className="inline-flex min-h-[44px] items-center rounded-lg px-3 text-sm font-semibold text-slate-500 hover:text-emerald-700"
        >
          비밀번호를 잊으셨나요?
        </Link>
      </div>
    </div>
  )
}
