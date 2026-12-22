'use server'

import { revalidatePath } from 'next/cache'
import { errorMessage, requireProfile } from '@/lib/auth'
import type { ActionResult, ActionResultWithId, Trap, TrapStatus } from '@/lib/types'

export type TrapInput = {
  code: string
  alias: string
  spec: string
  purchased_on: string
  memo: string
  location?: string
}

function revalidateTraps() {
  revalidatePath('/traps', 'layout')
  revalidatePath('/dashboard')
  revalidatePath('/calendar')
  revalidatePath('/tnr', 'layout')
}

export async function createTrapAction(input: TrapInput): Promise<ActionResultWithId> {
  try {
    const { supabase } = await requireProfile()
    if (!input.code.trim()) return { ok: false, error: '관리번호를 입력하세요.' }

    const { data, error } = await supabase.rpc('create_trap', {
      p_payload: {
        code: input.code.trim(),
        alias: input.alias.trim(),
        spec: input.spec.trim(),
        purchased_on: input.purchased_on || null,
        memo: input.memo.trim(),
        location: input.location?.trim() || '창고',
      },
    })
    if (error) return { ok: false, error: errorMessage(error) }
    const trap = data as Trap

    revalidateTraps()
    return { ok: true, id: trap.id }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}

export async function updateTrapInfoAction(trapId: string, input: TrapInput): Promise<ActionResult> {
  try {
    const { supabase, profile } = await requireProfile()
    if (profile.role !== 'admin') return { ok: false, error: '관리자만 포획틀 정보를 수정할 수 있습니다.' }
    if (!input.code.trim()) return { ok: false, error: '관리번호를 입력하세요.' }

    const { error } = await supabase
      .from('traps')
      .update({
        code: input.code.trim(),
        alias: input.alias.trim() || null,
        spec: input.spec.trim() || null,
        purchased_on: input.purchased_on || null,
        memo: input.memo.trim() || null,
      })
      .eq('id', trapId)
      .is('deleted_at', null)
    if (error) return { ok: false, error: errorMessage(error) }

    revalidateTraps()
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}

export async function finishCleaningAction(trapId: string, memo?: string): Promise<ActionResult> {
  try {
    const { supabase } = await requireProfile()
    const { error } = await supabase.rpc('trap_finish_cleaning', {
      p_trap_id: trapId,
      p_memo: memo?.trim() || null,
    })
    if (error) return { ok: false, error: errorMessage(error) }
    revalidateTraps()
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}

export async function changeTrapStatusAction(
  trapId: string,
  to: TrapStatus,
  memo?: string,
): Promise<ActionResult> {
  try {
    const { supabase } = await requireProfile()
    const { error } = await supabase.rpc('trap_change_status', {
      p_trap_id: trapId,
      p_to: to,
      p_memo: memo?.trim() || null,
    })
    if (error) return { ok: false, error: errorMessage(error) }
    revalidateTraps()
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}

export async function deleteTrapAction(trapId: string): Promise<ActionResult> {
  try {
    const { supabase, profile } = await requireProfile()
    if (profile.role !== 'admin') return { ok: false, error: '관리자만 포획틀을 삭제할 수 있습니다.' }

    const { data, error: findErr } = await supabase
      .from('traps')
      .select('id, status, current_case_id')
      .eq('id', trapId)
      .is('deleted_at', null)
      .maybeSingle()
    if (findErr) return { ok: false, error: errorMessage(findErr) }
    if (!data) return { ok: false, error: '포획틀을 찾을 수 없습니다.' }
    const trap = data as { id: string; status: TrapStatus; current_case_id: string | null }
    if (trap.current_case_id) return { ok: false, error: 'TNR 건에 연결된 포획틀은 삭제할 수 없습니다.' }
    if (!['사용 가능', '폐기'].includes(trap.status)) {
      return { ok: false, error: `'${trap.status}' 상태의 포획틀은 삭제할 수 없습니다. 먼저 폐기 처리하세요.` }
    }

    const { error } = await supabase
      .from('traps')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', trapId)
    if (error) return { ok: false, error: errorMessage(error) }

    revalidateTraps()
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}
