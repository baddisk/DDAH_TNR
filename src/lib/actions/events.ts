'use server'

import { revalidatePath } from 'next/cache'
import { errorMessage, requireProfile } from '@/lib/auth'
import type { ActionResult, ActionResultWithId, AppEvent, EventType } from '@/lib/types'

export type EventInput = {
  title: string
  type: EventType
  starts_at: string
  ends_at: string | null
  all_day: boolean
  assignee_id: string | null
  location: string
  notes: string
  case_id: string | null
}

function revalidateEvents(caseId?: string | null, logId?: string | null) {
  revalidatePath('/dashboard')
  revalidatePath('/calendar')
  if (caseId) revalidatePath('/tnr', 'layout')
  if (logId) revalidatePath('/logs', 'layout')
}

function validateEvent(input: EventInput): string | null {
  if (!input.title.trim()) return '일정 제목을 입력하세요.'
  if (!input.starts_at || Number.isNaN(new Date(input.starts_at).getTime())) return '시작 일시를 입력하세요.'
  if (input.ends_at && new Date(input.ends_at).getTime() < new Date(input.starts_at).getTime()) {
    return '종료 일시는 시작 일시보다 늦어야 합니다.'
  }
  return null
}

function toRow(input: EventInput) {
  return {
    title: input.title.trim(),
    type: input.type,
    starts_at: new Date(input.starts_at).toISOString(),
    ends_at: input.ends_at ? new Date(input.ends_at).toISOString() : null,
    all_day: input.all_day,
    assignee_id: input.assignee_id || null,
    location: input.location.trim() || null,
    notes: input.notes.trim() || null,
    case_id: input.case_id || null,
  }
}

export async function createEventAction(input: EventInput): Promise<ActionResultWithId> {
  try {
    const { supabase, profile } = await requireProfile()
    const invalid = validateEvent(input)
    if (invalid) return { ok: false, error: invalid }

    const { data, error } = await supabase
      .from('events')
      .insert({ ...toRow(input), auto: false, status: '예정', created_by: profile.id })
      .select('id')
      .single()
    if (error) return { ok: false, error: errorMessage(error) }

    revalidateEvents(input.case_id)
    return { ok: true, id: (data as { id: string }).id }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}

export async function updateEventAction(id: string, input: EventInput): Promise<ActionResult> {
  try {
    const { supabase } = await requireProfile()
    const invalid = validateEvent(input)
    if (invalid) return { ok: false, error: invalid }

    const { data: existingData, error: findErr } = await supabase.from('events').select('*').eq('id', id).maybeSingle()
    if (findErr) return { ok: false, error: errorMessage(findErr) }
    if (!existingData) return { ok: false, error: '일정을 찾을 수 없습니다.' }
    const existing = existingData as AppEvent

    const row = toRow(input)
    const { error } = await supabase.from('events').update(row).eq('id', id)
    if (error) return { ok: false, error: errorMessage(error) }

    // 일지의 후속 일정이면 일지 쪽 follow_up_at 도 맞춰줌
    if (existing.log_id) {
      await supabase
        .from('contact_logs')
        .update({ follow_up_at: row.starts_at, case_id: row.case_id })
        .eq('id', existing.log_id)
    }

    revalidateEvents(existing.case_id, existing.log_id)
    if (row.case_id && row.case_id !== existing.case_id) revalidateEvents(row.case_id)
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}

export async function completeEventAction(id: string, note?: string): Promise<ActionResult> {
  try {
    const { supabase, profile } = await requireProfile()
    const { data: existingData, error: findErr } = await supabase.from('events').select('*').eq('id', id).maybeSingle()
    if (findErr) return { ok: false, error: errorMessage(findErr) }
    if (!existingData) return { ok: false, error: '일정을 찾을 수 없습니다.' }
    const existing = existingData as AppEvent
    if (existing.status !== '예정') return { ok: false, error: '이미 처리된 일정입니다.' }

    const trimmedNote = note?.trim() || null
    const nowIso = new Date().toISOString()

    // 자동 생성된 '세척·소독' 일정은 포획틀을 '사용 가능'으로 되돌리는 RPC 로 처리
    if (existing.auto && existing.type === '세척·소독' && existing.trap_id) {
      const { error } = await supabase.rpc('trap_finish_cleaning', {
        p_trap_id: existing.trap_id,
        p_memo: trimmedNote,
      })
      if (error) return { ok: false, error: errorMessage(error) }
      revalidateEvents(existing.case_id, existing.log_id)
      revalidatePath('/traps', 'layout')
      return { ok: true }
    }

    const { error } = await supabase
      .from('events')
      .update({
        status: '완료',
        completed_at: nowIso,
        completed_by: profile.id,
        completion_note: trimmedNote,
      })
      .eq('id', id)
      .eq('status', '예정')
    if (error) return { ok: false, error: errorMessage(error) }

    // 후속 연락 일정을 완료하면 원래 일지도 '완료' 처리
    if (existing.log_id) {
      const { error: logErr } = await supabase
        .from('contact_logs')
        .update({ status: '완료', follow_up_done: true })
        .eq('id', existing.log_id)
      if (logErr) return { ok: false, error: errorMessage(logErr) }
    }

    revalidateEvents(existing.case_id, existing.log_id)
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}

export async function reopenEventAction(id: string): Promise<ActionResult> {
  try {
    const { supabase } = await requireProfile()
    const { data: existingData, error: findErr } = await supabase.from('events').select('*').eq('id', id).maybeSingle()
    if (findErr) return { ok: false, error: errorMessage(findErr) }
    if (!existingData) return { ok: false, error: '일정을 찾을 수 없습니다.' }
    const existing = existingData as AppEvent
    if (existing.auto) return { ok: false, error: '자동 생성된 일정은 TNR 건 화면에서 관리해야 합니다.' }
    if (existing.status !== '완료') return { ok: false, error: '완료된 일정만 되돌릴 수 있습니다.' }

    const { error } = await supabase
      .from('events')
      .update({ status: '예정', completed_at: null, completed_by: null, completion_note: null })
      .eq('id', id)
    if (error) return { ok: false, error: errorMessage(error) }

    if (existing.log_id) {
      await supabase
        .from('contact_logs')
        .update({ follow_up_done: false, status: '처리중' })
        .eq('id', existing.log_id)
        .eq('status', '완료')
    }

    revalidateEvents(existing.case_id, existing.log_id)
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}

export async function deleteEventAction(id: string): Promise<ActionResult> {
  try {
    const { supabase } = await requireProfile()
    const { data: existingData, error: findErr } = await supabase.from('events').select('*').eq('id', id).maybeSingle()
    if (findErr) return { ok: false, error: errorMessage(findErr) }
    if (!existingData) return { ok: false, error: '일정을 찾을 수 없습니다.' }
    const existing = existingData as AppEvent
    if (existing.auto) return { ok: false, error: '자동 생성된 일정은 삭제할 수 없습니다. TNR 건에서 처리하세요.' }

    const { error } = await supabase.from('events').delete().eq('id', id)
    if (error) return { ok: false, error: errorMessage(error) }

    if (existing.log_id) {
      await supabase
        .from('contact_logs')
        .update({ follow_up_at: null, follow_up_done: false })
        .eq('id', existing.log_id)
    }

    revalidateEvents(existing.case_id, existing.log_id)
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}
