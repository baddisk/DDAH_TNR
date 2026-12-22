'use server'

import { revalidatePath } from 'next/cache'
import { errorMessage, requireProfile } from '@/lib/auth'
import { createAdminClient } from '@/lib/supabase/admin'
import type { ActionResult, ActionResultWithId, Role } from '@/lib/types'

export type RulesInput = {
  org_name: string
  first_check_hours: number
  withdraw_days: number
  release_after_surgery_days: number
  morning_summary_time: string
}

export async function saveRulesAction(input: RulesInput): Promise<ActionResult> {
  try {
    const { supabase, profile } = await requireProfile()
    if (profile.role !== 'admin') return { ok: false, error: '관리자만 설정을 변경할 수 있습니다.' }

    const hours = Number(input.first_check_hours)
    const days = Number(input.withdraw_days)
    const releaseDays = Number(input.release_after_surgery_days)
    if (!Number.isFinite(hours) || hours < 1 || hours > 72) {
      return { ok: false, error: '첫 점검 간격은 1~72시간 사이로 입력하세요.' }
    }
    if (!Number.isFinite(days) || days < 1 || days > 30) {
      return { ok: false, error: '미포획 철수 기한은 1~30일 사이로 입력하세요.' }
    }
    if (!Number.isFinite(releaseDays) || releaseDays < 0 || releaseDays > 30) {
      return { ok: false, error: '방사 대기 기간은 0~30일 사이로 입력하세요.' }
    }
    const time = /^\d{2}:\d{2}/.test(input.morning_summary_time)
      ? input.morning_summary_time.slice(0, 5)
      : '08:00'

    const { error } = await supabase
      .from('app_settings')
      .update({
        org_name: input.org_name.trim() || '동물보호소',
        first_check_hours: Math.round(hours),
        withdraw_days: Math.round(days),
        release_after_surgery_days: Math.round(releaseDays),
        morning_summary_time: time,
      })
      .eq('id', 1)
    if (error) return { ok: false, error: errorMessage(error) }

    revalidatePath('/settings')
    revalidatePath('/', 'layout')
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}

export type HospitalInput = {
  name: string
  phone: string
  default_keep_trap: boolean
  memo: string
}

export async function saveHospitalAction(id: string | null, input: HospitalInput): Promise<ActionResultWithId> {
  try {
    const { supabase, profile } = await requireProfile()
    if (profile.role !== 'admin') return { ok: false, error: '관리자만 병원 정보를 변경할 수 있습니다.' }
    if (!input.name.trim()) return { ok: false, error: '병원 이름을 입력하세요.' }

    const row = {
      name: input.name.trim(),
      phone: input.phone.trim() || null,
      default_keep_trap: input.default_keep_trap,
      memo: input.memo.trim() || null,
    }

    if (id) {
      const { data, error } = await supabase.from('hospitals').update(row).eq('id', id).select('id').maybeSingle()
      if (error) return { ok: false, error: errorMessage(error) }
      if (!data) return { ok: false, error: '병원을 찾을 수 없습니다.' }
      revalidatePath('/settings')
      revalidatePath('/tnr')
      return { ok: true, id }
    }

    const { data, error } = await supabase.from('hospitals').insert(row).select('id').single()
    if (error) return { ok: false, error: errorMessage(error) }
    revalidatePath('/settings')
    revalidatePath('/tnr')
    return { ok: true, id: (data as { id: string }).id }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}

export async function deleteHospitalAction(id: string): Promise<ActionResult> {
  try {
    const { supabase, profile } = await requireProfile()
    if (profile.role !== 'admin') return { ok: false, error: '관리자만 병원 정보를 변경할 수 있습니다.' }
    const { error } = await supabase.from('hospitals').update({ deleted_at: new Date().toISOString() }).eq('id', id)
    if (error) return { ok: false, error: errorMessage(error) }
    revalidatePath('/settings')
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}

export async function setStaffRoleAction(userId: string, role: Role): Promise<ActionResult> {
  try {
    const { supabase, profile } = await requireProfile()
    if (profile.role !== 'admin') return { ok: false, error: '관리자만 권한을 변경할 수 있습니다.' }
    if (userId === profile.id) return { ok: false, error: '본인의 권한은 변경할 수 없습니다.' }

    const { error } = await supabase.from('profiles').update({ role }).eq('id', userId)
    if (error) return { ok: false, error: errorMessage(error) }
    revalidatePath('/settings')
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}

export async function setStaffActiveAction(userId: string, active: boolean): Promise<ActionResult> {
  try {
    const { supabase, profile } = await requireProfile()
    if (profile.role !== 'admin') return { ok: false, error: '관리자만 계정을 변경할 수 있습니다.' }
    if (userId === profile.id) return { ok: false, error: '본인 계정은 비활성화할 수 없습니다.' }

    const { error } = await supabase.from('profiles').update({ active }).eq('id', userId)
    if (error) return { ok: false, error: errorMessage(error) }
    revalidatePath('/settings')
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}

export type NewStaffInput = {
  email: string
  name: string
  role: Role
  password: string
}

export async function addStaffAction(input: NewStaffInput): Promise<ActionResultWithId> {
  try {
    const { profile } = await requireProfile()
    if (profile.role !== 'admin') return { ok: false, error: '관리자만 계정을 추가할 수 있습니다.' }

    const email = input.email.trim().toLowerCase()
    const name = input.name.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: '올바른 이메일 주소를 입력하세요.' }
    if (!name) return { ok: false, error: '이름을 입력하세요.' }
    if (input.password.length < 6) return { ok: false, error: '초기 비밀번호는 6자 이상으로 정하세요.' }
    if (!['admin', 'staff'].includes(input.role)) return { ok: false, error: '역할이 올바르지 않습니다.' }

    const admin = createAdminClient()
    if (!admin) {
      return {
        ok: false,
        error:
          'SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않아 앱에서 계정을 만들 수 없습니다. Supabase 대시보드의 Authentication > Users 에서 직접 추가하거나, 환경변수를 설정해 주세요.',
      }
    }

    const { data, error } = await admin.auth.admin.createUser({
      email,
      password: input.password,
      email_confirm: true,
      user_metadata: { name },
    })
    if (error) {
      const msg = error.message.toLowerCase()
      if (msg.includes('already') || msg.includes('registered') || msg.includes('exists')) {
        return { ok: false, error: '이미 가입된 이메일입니다.' }
      }
      return { ok: false, error: errorMessage(error) }
    }
    const userId = data.user?.id
    if (!userId) return { ok: false, error: '계정을 만들지 못했습니다.' }

    const { error: roleErr } = await admin.from('profiles').update({ role: input.role, name, email }).eq('id', userId)
    if (roleErr) return { ok: false, error: `계정은 만들었지만 권한 설정에 실패했습니다: ${errorMessage(roleErr)}` }

    revalidatePath('/settings')
    return { ok: true, id: userId }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}
