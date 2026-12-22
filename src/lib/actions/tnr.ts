'use server'

import { revalidatePath } from 'next/cache'
import { errorMessage, requireProfile } from '@/lib/auth'
import type { ActionResult, ActionResultWithId, CaseActionName, TnrCase } from '@/lib/types'

export type CaseInput = {
  site_name: string
  address: string
  reporter_name: string
  reporter_phone: string
  cat_desc: string
  expected_count: number | null
  assignee_id: string
  planned_install_at: string
  notes: string
  source_log_id?: string | null
}

function revalidateCase(caseId?: string, logId?: string | null) {
  revalidatePath('/dashboard')
  revalidatePath('/calendar')
  revalidatePath('/tnr', 'layout')
  revalidatePath('/traps', 'layout')
  revalidatePath('/logs', 'layout')
  if (caseId) revalidatePath(`/tnr/${caseId}`)
  if (logId) revalidatePath(`/logs/${logId}`)
}

export async function createCaseAction(input: CaseInput): Promise<ActionResultWithId> {
  try {
    const { supabase } = await requireProfile()
    if (!input.site_name.trim()) return { ok: false, error: '현장명을 입력하세요.' }
    if (!input.planned_install_at) return { ok: false, error: '포획틀 설치 예정일시를 입력하세요.' }

    const { data, error } = await supabase.rpc('create_tnr_case', {
      p_payload: {
        site_name: input.site_name.trim(),
        address: input.address.trim(),
        reporter_name: input.reporter_name.trim(),
        reporter_phone: input.reporter_phone.trim(),
        cat_desc: input.cat_desc.trim(),
        expected_count: input.expected_count,
        assignee_id: input.assignee_id || null,
        planned_install_at: input.planned_install_at,
        notes: input.notes.trim(),
        source_log_id: input.source_log_id || null,
      },
    })
    if (error) return { ok: false, error: errorMessage(error) }
    const created = data as TnrCase

    if (input.source_log_id) {
      await supabase.from('contact_logs').update({ case_id: created.id }).eq('id', input.source_log_id)
      await supabase
        .from('contact_logs')
        .update({ status: '처리중' })
        .eq('id', input.source_log_id)
        .eq('status', '미처리')
    }

    revalidateCase(created.id, input.source_log_id)
    revalidatePath('/logs')
    return { ok: true, id: created.id }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}

export async function updateCaseInfoAction(caseId: string, input: CaseInput): Promise<ActionResult> {
  try {
    const { supabase } = await requireProfile()
    if (!input.site_name.trim()) return { ok: false, error: '현장명을 입력하세요.' }

    const { data: currentData, error: findErr } = await supabase
      .from('tnr_cases')
      .select('id, status, closed_at')
      .eq('id', caseId)
      .is('deleted_at', null)
      .maybeSingle()
    if (findErr) return { ok: false, error: errorMessage(findErr) }
    if (!currentData) return { ok: false, error: 'TNR 건을 찾을 수 없습니다.' }
    const current = currentData as { id: string; status: string; closed_at: string | null }

    const update: Record<string, unknown> = {
      site_name: input.site_name.trim(),
      address: input.address.trim() || null,
      reporter_name: input.reporter_name.trim() || null,
      reporter_phone: input.reporter_phone.trim() || null,
      cat_desc: input.cat_desc.trim() || null,
      expected_count: input.expected_count,
      assignee_id: input.assignee_id || null,
      notes: input.notes.trim() || null,
    }
    if (input.planned_install_at) update.planned_install_at = new Date(input.planned_install_at).toISOString()

    const { error } = await supabase.from('tnr_cases').update(update).eq('id', caseId)
    if (error) return { ok: false, error: errorMessage(error) }

    // 설치 예정 상태라면 자동 생성된 '포획틀 설치' 일정도 함께 맞춤
    if (current.status === '설치 예정' && input.planned_install_at) {
      await supabase
        .from('events')
        .update({
          title: `포획틀 설치 · ${input.site_name.trim()}`,
          starts_at: new Date(input.planned_install_at).toISOString(),
          assignee_id: input.assignee_id || null,
          location: input.address.trim() || null,
        })
        .eq('case_id', caseId)
        .eq('auto', true)
        .eq('type', '포획틀 설치')
        .eq('status', '예정')
    }

    revalidateCase(caseId)
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}

export async function advanceCaseAction(
  caseId: string,
  action: CaseActionName,
  payload: Record<string, unknown>,
): Promise<ActionResult> {
  try {
    const { supabase } = await requireProfile()
    const { error } = await supabase.rpc('tnr_advance', {
      p_case_id: caseId,
      p_action: action,
      p_payload: payload,
    })
    if (error) return { ok: false, error: errorMessage(error) }

    revalidateCase(caseId)
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}

export async function recoverTrapAction(trapId: string, memo?: string): Promise<ActionResult> {
  try {
    const { supabase } = await requireProfile()
    const { error } = await supabase.rpc('trap_recover', {
      p_trap_id: trapId,
      p_memo: memo?.trim() || null,
    })
    if (error) return { ok: false, error: errorMessage(error) }

    revalidatePath('/dashboard')
    revalidatePath('/calendar')
    revalidatePath('/tnr', 'layout')
    revalidatePath('/traps', 'layout')
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}
