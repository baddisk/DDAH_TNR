'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createClient, isSupabaseConfigured } from '@/lib/supabase/server'
import { errorMessage, requireProfile } from '@/lib/auth'
import type { ActionResult } from '@/lib/types'

export type AuthFormState = { error?: string; message?: string } | null

async function getOrigin(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '')
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000'
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
  return `${proto}://${host}`
}

export async function signInAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  if (!isSupabaseConfigured()) return { error: 'Supabase 환경변수가 설정되지 않았습니다.' }

  const email = String(formData.get('email') ?? '').trim().toLowerCase()
  const password = String(formData.get('password') ?? '')
  if (!email || !password) return { error: '이메일과 비밀번호를 모두 입력하세요.' }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) return { error: errorMessage(error) }

  redirect('/dashboard')
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}

export async function requestPasswordResetAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  if (!isSupabaseConfigured()) return { error: 'Supabase 환경변수가 설정되지 않았습니다.' }

  const email = String(formData.get('email') ?? '').trim().toLowerCase()
  if (!email) return { error: '이메일을 입력하세요.' }

  const supabase = await createClient()
  const origin = await getOrigin()
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/reset-password`,
  })

  if (error) {
    const msg = error.message || ''
    if (msg.toLowerCase().includes('rate') || msg.toLowerCase().includes('security')) {
      return { error: '요청이 너무 잦습니다. 잠시 후 다시 시도해 주세요.' }
    }
    if (msg.toLowerCase().includes('fetch') || msg.toLowerCase().includes('network')) {
      return { error: '네트워크 연결을 확인해 주세요.' }
    }
  }

  return { message: '가입된 이메일이라면 비밀번호 재설정 링크를 보냈습니다. 메일함을 확인해 주세요.' }
}

export async function updatePasswordAction(
  _prev: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const password = String(formData.get('password') ?? '')
  const confirm = String(formData.get('confirm') ?? '')

  if (password.length < 6) return { error: '비밀번호는 6자 이상으로 정해 주세요.' }
  if (password !== confirm) return { error: '비밀번호 확인이 일치하지 않습니다.' }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: '재설정 링크가 만료되었습니다. 비밀번호 찾기를 다시 진행해 주세요.' }

  const { error } = await supabase.auth.updateUser({ password })
  if (error) return { error: errorMessage(error) }

  redirect('/dashboard')
}

export async function updateMyNameAction(name: string): Promise<ActionResult> {
  try {
    const { supabase, profile } = await requireProfile()
    const trimmed = name.trim()
    if (!trimmed) return { ok: false, error: '이름을 입력하세요.' }
    if (trimmed.length > 30) return { ok: false, error: '이름은 30자 이내로 입력하세요.' }
    const { error } = await supabase.from('profiles').update({ name: trimmed }).eq('id', profile.id)
    if (error) return { ok: false, error: errorMessage(error) }
    revalidatePath('/', 'layout')
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}
