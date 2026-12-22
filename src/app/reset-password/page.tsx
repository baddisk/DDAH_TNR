import { redirect } from 'next/navigation'
import { isSupabaseConfigured } from '@/lib/supabase/server'
import { ResetPasswordForm } from './ResetPasswordForm'
import { LogoMark } from '@/components/ui'

export const metadata = { title: '비밀번호 재설정' }

export default function ResetPasswordPage() {
  if (!isSupabaseConfigured()) redirect('/setup')

  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <LogoMark />
          <span className="text-lg font-extrabold tracking-tight">TNR 일지</span>
        </div>
        <div className="card p-6">
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900">새 비밀번호 설정</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
            앞으로 사용할 새 비밀번호를 입력해 주세요. 6자 이상을 권장합니다.
          </p>
          <div className="mt-5">
            <ResetPasswordForm />
          </div>
        </div>
      </div>
    </div>
  )
}
