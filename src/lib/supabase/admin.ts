import { createClient as createSupabaseClient } from '@supabase/supabase-js'

export function isServiceRoleConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY,
  )
}

/**
 * service_role 클라이언트 — RLS 를 우회하므로 반드시 서버에서 관리자 권한을 확인한 뒤에만 사용하세요.
 * SUPABASE_SERVICE_ROLE_KEY 가 없으면 null 을 반환합니다.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return null
  return createSupabaseClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}
