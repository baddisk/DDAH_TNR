'use server'

import { revalidatePath } from 'next/cache'
import { errorMessage, requireProfile } from '@/lib/auth'
import { isValidDateKey, phoneSearchDigits } from '@/lib/format'
import type { Category, Channel, ContactLog, Direction, LogStatus } from '@/lib/types'

export type LogInput = {
  occurred_at: string
  channel: Channel
  direction: Direction
  contact_name: string
  contact_phone: string
  category: Category
  content: string
  status: LogStatus
  assignee_id: string | null
  case_id: string | null
  follow_up: boolean
  follow_up_at: string | null
  follow_up_assignee_id: string | null
}

export type SaveLogResult =
  | { ok: true; id: string; warning?: string }
  | { ok: false; error: string }

function revalidateLogs(id?: string, caseId?: string | null) {
  revalidatePath('/dashboard')
  revalidatePath('/logs', 'layout')
  revalidatePath('/calendar')
  if (caseId) revalidatePath('/tnr', 'layout')
  if (id) revalidatePath(`/logs/${id}`)
}

function followUpTitle(name: string | null, category: string): string {
  return `후속 연락 · ${name?.trim() || category}`
}

export async function saveLogAction(input: LogInput, id?: string): Promise<SaveLogResult> {
  try {
    const { supabase, profile } = await requireProfile()

    const content = input.content.trim()
    if (!content) return { ok: false, error: '통화·문자 내용을 입력하세요.' }
    if (!input.occurred_at || Number.isNaN(new Date(input.occurred_at).getTime())) {
      return { ok: false, error: '발생 일시를 입력하세요.' }
    }
    const followUpAt = input.follow_up && input.follow_up_at ? new Date(input.follow_up_at).toISOString() : null
    if (input.follow_up && !followUpAt) {
      return { ok: false, error: '후속 일정 일시를 입력하세요.' }
    }

    const base = {
      occurred_at: new Date(input.occurred_at).toISOString(),
      channel: input.channel,
      direction: input.direction,
      contact_name: input.contact_name.trim() || null,
      contact_phone: input.contact_phone.trim() || null,
      phone_digits: phoneSearchDigits(input.contact_phone),
      category: input.category,
      content,
      status: input.status,
      assignee_id: input.assignee_id || null,
      case_id: input.case_id || null,
      follow_up_at: followUpAt,
    }

    // ---------- 새 일지 ----------
    if (!id) {
      const { data, error } = await supabase
        .from('contact_logs')
        .insert({ ...base, created_by: profile.id, follow_up_done: false })
        .select('id')
        .single()
      if (error) return { ok: false, error: errorMessage(error) }

      const logId = (data as { id: string }).id
      let warning: string | undefined

      if (followUpAt) {
        const { error: evErr } = await supabase.from('events').insert({
          title: followUpTitle(base.contact_name, base.category),
          type: '후속 연락',
          starts_at: followUpAt,
          auto: false,
          case_id: base.case_id,
          log_id: logId,
          assignee_id: input.follow_up_assignee_id || base.assignee_id || profile.id,
          created_by: profile.id,
        })
        if (evErr) warning = `일지는 저장했지만 후속 일정 생성에 실패했습니다: ${errorMessage(evErr)}`
      }

      revalidateLogs(logId, base.case_id)
      return { ok: true, id: logId, warning }
    }

    // ---------- 수정 ----------
    const { data: existingData, error: findErr } = await supabase
      .from('contact_logs')
      .select('*')
      .eq('id', id)
      .is('deleted_at', null)
      .maybeSingle()
    if (findErr) return { ok: false, error: errorMessage(findErr) }
    if (!existingData) return { ok: false, error: '일지를 찾을 수 없습니다.' }
    const existing = existingData as ContactLog

    const { data: pendingData, error: pendingErr } = await supabase
      .from('events')
      .select('*')
      .eq('log_id', id)
      .eq('type', '후속 연락')
      .eq('status', '예정')
      .order('starts_at', { ascending: true })
      .limit(1)
    if (pendingErr) return { ok: false, error: errorMessage(pendingErr) }
    const pending = ((pendingData ?? []) as unknown as Array<{ id: string }>)[0] ?? null

    const followUpDone = followUpAt ? (pending ? existing.follow_up_done : false) : false
    const { error: updErr } = await supabase
      .from('contact_logs')
      .update({ ...base, follow_up_done: followUpDone })
      .eq('id', id)
    if (updErr) return { ok: false, error: errorMessage(updErr) }

    let warning: string | undefined
    if (followUpAt) {
      const assignee = input.follow_up_assignee_id || base.assignee_id || profile.id
      if (pending) {
        const { error: evErr } = await supabase
          .from('events')
          .update({
            title: followUpTitle(base.contact_name, base.category),
            starts_at: followUpAt,
            assignee_id: assignee,
            case_id: base.case_id,
          })
          .eq('id', pending.id)
        if (evErr) warning = `일지는 수정했지만 후속 일정 변경에 실패했습니다: ${errorMessage(evErr)}`
      } else {
        const { error: evErr } = await supabase.from('events').insert({
          title: followUpTitle(base.contact_name, base.category),
          type: '후속 연락',
          starts_at: followUpAt,
          auto: false,
          case_id: base.case_id,
          log_id: id,
          assignee_id: assignee,
          created_by: profile.id,
        })
        if (evErr) warning = `일지는 수정했지만 후속 일정 생성에 실패했습니다: ${errorMessage(evErr)}`
      }
    } else {
      const { error: evErr } = await supabase
        .from('events')
        .update({ status: '취소' })
        .eq('log_id', id)
        .eq('type', '후속 연락')
        .eq('status', '예정')
      if (evErr) warning = `일지는 수정했지만 후속 일정 취소에 실패했습니다: ${errorMessage(evErr)}`
    }

    revalidateLogs(id, base.case_id)
    if (existing.case_id && existing.case_id !== base.case_id) revalidatePath(`/tnr/${existing.case_id}`)
    return { ok: true, id, warning }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}

/** 일지 상세에서 '후속 일정 잡기' — 후속 연락 일정을 새로 만들고 일지와 연결 */
export async function createFollowUpAction(
  logId: string,
  startsAtIso: string,
  assigneeId: string | null,
): Promise<{ ok: true; eventId: string } | { ok: false; error: string }> {
  try {
    const { supabase, profile } = await requireProfile()
    const startsAt = new Date(startsAtIso)
    if (Number.isNaN(startsAt.getTime())) return { ok: false, error: '후속 일정 일시를 입력하세요.' }

    const { data: logData, error: findErr } = await supabase
      .from('contact_logs')
      .select('id, contact_name, category, case_id, assignee_id, deleted_at')
      .eq('id', logId)
      .is('deleted_at', null)
      .maybeSingle()
    if (findErr) return { ok: false, error: errorMessage(findErr) }
    if (!logData) return { ok: false, error: '일지를 찾을 수 없습니다.' }
    const log = logData as Pick<ContactLog, 'id' | 'contact_name' | 'category' | 'case_id' | 'assignee_id'>

    const { data: evData, error: evErr } = await supabase
      .from('events')
      .insert({
        title: followUpTitle(log.contact_name, log.category),
        type: '후속 연락',
        starts_at: startsAt.toISOString(),
        auto: false,
        case_id: log.case_id,
        log_id: logId,
        assignee_id: assigneeId || log.assignee_id || profile.id,
        created_by: profile.id,
      })
      .select('id')
      .single()
    if (evErr) return { ok: false, error: errorMessage(evErr) }

    const { error: updErr } = await supabase
      .from('contact_logs')
      .update({ follow_up_at: startsAt.toISOString(), follow_up_done: false })
      .eq('id', logId)
    if (updErr) return { ok: false, error: errorMessage(updErr) }

    revalidateLogs(logId, log.case_id)
    return { ok: true, eventId: (evData as { id: string }).id }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}

export async function setLogStatusAction(id: string, status: LogStatus): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { supabase, profile } = await requireProfile()
    const { data, error } = await supabase
      .from('contact_logs')
      .update({ status, ...(status === '완료' ? { follow_up_done: true } : {}) })
      .eq('id', id)
      .is('deleted_at', null)
      .select('case_id')
      .maybeSingle()
    if (error) return { ok: false, error: errorMessage(error) }
    if (!data) return { ok: false, error: '일지를 찾을 수 없습니다.' }

    if (status === '완료') {
      const { error: evErr } = await supabase
        .from('events')
        .update({
          status: '완료',
          completed_at: new Date().toISOString(),
          completed_by: profile.id,
          completion_note: '일지에서 처리 완료',
        })
        .eq('log_id', id)
        .eq('type', '후속 연락')
        .eq('status', '예정')
      if (evErr) return { ok: false, error: errorMessage(evErr) }
    }

    revalidateLogs(id, (data as { case_id: string | null }).case_id)
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}

export async function deleteLogAction(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { supabase } = await requireProfile()
    const { data, error } = await supabase
      .from('contact_logs')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', id)
      .is('deleted_at', null)
      .select('case_id')
      .maybeSingle()
    if (error) return { ok: false, error: errorMessage(error) }
    if (!data) return { ok: false, error: '일지를 찾을 수 없습니다.' }

    await supabase
      .from('events')
      .update({ status: '취소' })
      .eq('log_id', id)
      .eq('status', '예정')

    revalidateLogs(id, (data as { case_id: string | null }).case_id)
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}

export async function saveDailyNoteAction(dateKey: string, content: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    if (!isValidDateKey(dateKey)) return { ok: false, error: '날짜 형식이 올바르지 않습니다.' }
    const { supabase, profile } = await requireProfile()
    const { error } = await supabase
      .from('daily_notes')
      .upsert(
        { note_date: dateKey, content, updated_by: profile.id, updated_at: new Date().toISOString() },
        { onConflict: 'note_date' },
      )
    if (error) return { ok: false, error: errorMessage(error) }
    revalidatePath('/logs')
    revalidatePath('/', 'layout')
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errorMessage(e) }
  }
}
