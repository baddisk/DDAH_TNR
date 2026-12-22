import { cache } from 'react'
import { createClient } from './supabase/server'
import type { Profile } from './types'

export type SessionInfo = {
  supabase: Awaited<ReturnType<typeof createClient>>
  user: { id: string; email?: string | null } | null
  profile: Profile | null
}

type AuthState = {
  supabase: Awaited<ReturnType<typeof createClient>>
  user: { id: string; email?: string | null } | null
}

/**
 * 요청 단위로 캐시되는 인증 상태.
 * - getUser() 는 매 요청마다 Auth 서버로 왕복하지만,
 *   getClaims() 는 비대칭 서명 키(JWKS)로 로컬 검증하므로 훨씬 빠릅니다.
 *   (액세스 토큰이 만료되면 내부 getSession 이 자동으로 갱신을 시도합니다)
 * - 미들웨어와 레이아웃이 같은 요청에서 공유하지는 않지만(별도 실행 환경),
 *   레이아웃·페이지·서버 액션 사이에서는 이 캐시로 한 번만 실행됩니다.
 */
export const getAuthState = cache(async (): Promise<AuthState> => {
  const supabase = await createClient()
  try {
    const { data, error } = await supabase.auth.getClaims()
    const claims = !error ? data?.claims : null
    if (!claims || typeof claims.sub !== 'string') {
      return { supabase, user: null }
    }
    const email = typeof claims.email === 'string' ? claims.email : null
    return { supabase, user: { id: claims.sub, email } }
  } catch {
    return { supabase, user: null }
  }
})

/** 요청 단위 캐시: 레이아웃과 페이지가 같은 프로필을 두 번 조회하지 않습니다. */
export const getProfileById = cache(async (userId: string): Promise<Profile | null> => {
  const supabase = await createClient()
  const { data } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
  return (data as Profile | null) ?? null
})

export const getSession = cache(async (): Promise<SessionInfo> => {
  const { supabase, user } = await getAuthState()
  if (!user) {
    return { supabase, user: null, profile: null }
  }
  const profile = await getProfileById(user.id)
  return { supabase, user, profile }
})

/** 서버 액션용: 로그인 + 활성 계정 확인 */
export async function requireProfile() {
  const session = await getSession()
  if (!session.user || !session.profile || !session.profile.active) {
    throw new Error('로그인이 필요합니다. 다시 로그인해 주세요.')
  }
  return {
    supabase: session.supabase,
    user: session.user,
    profile: session.profile,
  }
}

/** 오류를 사용자에게 보여줄 한국어 메시지로 변환 */
export function errorMessage(e: unknown): string {
  if (!e) return '알 수 없는 오류가 발생했습니다.'
  if (typeof e === 'string') return e
  const err = e as { message?: string; code?: string }
  let msg = err.message || '알 수 없는 오류가 발생했습니다.'

  if (msg === 'Invalid login credentials') return '이메일 또는 비밀번호가 올바르지 않습니다.'
  if (msg === 'Email not confirmed') return '이메일 인증이 완료되지 않은 계정입니다. 관리자에게 문의하세요.'
  if (msg.includes('Database error saving new user')) return '계정을 만들지 못했습니다. 같은 이메일이 이미 있는지 확인하세요.'
  if (err.code === '23505' || msg.includes('duplicate key')) return '이미 같은 값이 등록되어 있습니다.'
  if (err.code === '23503' || msg.includes('foreign key')) return '연결된 자료가 있어 처리할 수 없습니다.'
  if (msg.includes('JWT') || msg.includes('jwt')) return '로그인이 만료되었습니다. 다시 로그인해 주세요.'
  if (msg.includes('Failed to fetch') || msg.includes('fetch failed') || msg.includes('NetworkError')) {
    return '네트워크 연결을 확인해 주세요.'
  }
  return msg
}
