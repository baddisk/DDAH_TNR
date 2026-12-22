import { redirect } from 'next/navigation'
import { isSupabaseConfigured } from '@/lib/supabase/server'
import { getAuthState, getProfileById } from '@/lib/auth'
import { fetchSettings } from '@/lib/queries'
import { AppShell } from '@/components/AppShell'
import { LogoMark } from '@/components/ui'
import { signOutAction } from '@/lib/actions/auth'
import type { Profile } from '@/lib/types'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured()) redirect('/setup')

  const { supabase, user } = await getAuthState()
  if (!user) redirect('/login')

  // 프로필·설정·기한 지남 건수를 한 번에 병렬 조회 (프로필은 페이지의 requireProfile 과 캐시 공유)
  const [profile, settings, overdue] = await Promise.all([
    getProfileById(user.id),
    fetchSettings(),
    supabase
      .from('events')
      .select('id', { count: 'exact', head: true })
      .eq('status', '예정')
      .lt('starts_at', new Date().toISOString()),
  ])

  if (!profile || !profile.active) {
    return <BlockedScreen profile={profile} />
  }

  return (
    <AppShell
      profile={{ id: profile.id, name: profile.name || '직원', role: profile.role }}
      orgName={settings.org_name}
      alertCount={overdue.count ?? 0}
    >
      {children}
    </AppShell>
  )
}

function BlockedScreen({ profile }: { profile: Profile | null }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 px-4">
      <div className="card w-full max-w-sm p-6 text-center">
        <LogoMark className="mx-auto mb-4 h-12 w-12 rounded-2xl" iconClass="h-6 w-6" />
        <h1 className="text-lg font-extrabold text-slate-900">
          {profile ? '사용이 중지된 계정입니다' : '프로필 정보를 찾을 수 없습니다'}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          {profile
            ? '관리자에게 계정 활성화를 요청하세요. 퇴사 등으로 계정이 비활성화되었을 수 있습니다.'
            : '데이터베이스 스키마(supabase/schema.sql)를 먼저 실행했는지 확인하거나, 관리자에게 문의하세요.'}
        </p>
        <form action={signOutAction} className="mt-5">
          <button type="submit" className="btn btn-secondary w-full">
            다른 계정으로 로그인
          </button>
        </form>
      </div>
    </div>
  )
}
