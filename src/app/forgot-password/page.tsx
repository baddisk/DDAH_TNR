import Link from 'next/link'
import { redirect } from 'next/navigation'
import { isSupabaseConfigured } from '@/lib/supabase/server'
import { ForgotPasswordForm } from './ForgotPasswordForm'
import { LogoMark } from '@/components/ui'

export const metadata = { title: '비밀번호 찾기' }

export default function ForgotPasswordPage() {
  if (!isSupabaseConfigured()) redirect('/setup')

  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <LogoMark />
          <span className="text-lg font-extrabold tracking-tight">TNR 일지</span>
        </div>
        <div className="card p-6">
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900">비밀번호 찾기</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
            가입된 이메일을 입력하면 비밀번호를 새로 설정할 수 있는 링크를 보내드립니다.
          </p>
          <div className="mt-5">
            <ForgotPasswordForm />
          </div>
        </div>
        <p className="mt-5 text-center">
          <Link href="/login" className="text-sm font-semibold text-slate-500 hover:text-emerald-700">
            ← 로그인으로 돌아가기
          </Link>
        </p>
      </div>
    </div>
  )
}
