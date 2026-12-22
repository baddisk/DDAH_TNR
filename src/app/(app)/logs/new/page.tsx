import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requireProfile } from '@/lib/auth'
import { fetchLookups } from '@/lib/queries'
import { LogForm, type LogFormInitial } from '@/components/LogForm'
import { PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icons'
import {
  addDaysKey,
  formatPhone,
  isValidDateKey,
  kstInputValue,
  kstTimeKey,
  todayKeyKst,
} from '@/lib/format'
import type { AppEvent, ContactLog, TnrCase } from '@/lib/types'

export const metadata = { title: '새 일지' }

type SP = Record<string, string | string[] | undefined>

function pick(v: string | string[] | undefined): string {
  return typeof v === 'string' ? v : ''
}

export default async function NewLogPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams
  const { supabase, profile } = await requireProfile()
  // 조건부 조회(연결 건·후속 일정)와 병렬로 진행하고 렌더 직전에 기다립니다.
  const lookupsPromise = fetchLookups()

  const now = new Date()
  const todayKey = todayKeyKst()
  const dateParam = pick(sp.date)
  const occurredAt = `${isValidDateKey(dateParam) ? dateParam : todayKey}T${kstTimeKey(now)}`
  const caseIdParam = pick(sp.case_id)
  const followupId = pick(sp.followup)

  const initial: LogFormInitial = {
    occurred_at: occurredAt,
    channel: '전화',
    direction: '수신',
    contact_name: '',
    contact_phone: '',
    category: '기타',
    content: '',
    status: '미처리',
    assignee_id: profile.id,
    case_id: '',
    follow_up: false,
    follow_up_at: '',
    follow_up_assignee_id: '',
  }

  let heading = '새 일지'
  let subtitle = '통화·문자·방문 내용을 기록하고, 필요하면 후속 일정을 함께 잡으세요.'
  let completeEventId: string | null = null
  let notice: string | null = null
  let cancelHref = isValidDateKey(dateParam) ? `/logs?date=${dateParam}` : '/logs'

  // ---------- 일지에서 TNR 건 만들기 → 여기로 오는 경우(연결 건으로 일지 추가) ----------
  if (caseIdParam) {
    const { data } = await supabase
      .from('tnr_cases')
      .select('id, case_no, site_name, reporter_name, reporter_phone, assignee_id, deleted_at')
      .eq('id', caseIdParam)
      .is('deleted_at', null)
      .maybeSingle()
    const c = data as
      | Pick<TnrCase, 'id' | 'case_no' | 'site_name' | 'reporter_name' | 'reporter_phone' | 'assignee_id'>
      | null
    if (c) {
      initial.case_id = c.id
      initial.category = 'TNR'
      initial.contact_name = c.reporter_name ?? ''
      initial.contact_phone = c.reporter_phone ? formatPhone(c.reporter_phone) : ''
      initial.assignee_id = c.assignee_id ?? profile.id
      heading = 'TNR 건에 일지 추가'
      subtitle = `${c.case_no} · ${c.site_name}`
      cancelHref = `/tnr/${c.id}`
    }
  }

  // ---------- 후속 연락 대기 → 새 일지 작성 ----------
  if (followupId) {
    const { data: logData } = await supabase
      .from('contact_logs')
      .select('*')
      .eq('id', followupId)
      .is('deleted_at', null)
      .maybeSingle()
    const log = logData as ContactLog | null
    if (log) {
      const { data: evData } = await supabase
        .from('events')
        .select('*')
        .eq('log_id', log.id)
        .eq('type', '후속 연락')
        .eq('status', '예정')
        .order('starts_at', { ascending: true })
        .limit(1)
      const pending = ((evData ?? []) as unknown as AppEvent[])[0] ?? null

      initial.direction = '발신'
      initial.channel = '전화'
      initial.contact_name = log.contact_name ?? ''
      initial.contact_phone = log.contact_phone ? formatPhone(log.contact_phone) : ''
      initial.category = log.category
      initial.case_id = log.case_id ?? ''
      initial.assignee_id = log.assignee_id ?? profile.id
      initial.status = '완료'
      if (!log.case_id && caseIdParam) {
        initial.case_id = caseIdParam
      }
      completeEventId = pending?.id ?? null
      heading = '후속 연락 기록'
      subtitle = '후속 연락 결과를 새 일지로 남깁니다.'
      cancelHref = `/logs/${log.id}`
      if (!pending) {
        notice = '이 일지에는 예정된 후속 일정이 없어 새 일지만 추가됩니다.'
      }
    }
  }

  const lookups = await lookupsPromise

  if (!lookups.profiles.some((p) => p.id === profile.id)) {
    // 방어용 (보통 발생하지 않음)
    redirect('/login')
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="no-print mb-3">
        <Link href={cancelHref} className="btn btn-ghost btn-sm -ml-2">
          <Icon name="chevronLeft" className="h-4 w-4" />
          뒤로
        </Link>
      </div>
      <PageHeader title={heading} subtitle={subtitle} />
      {notice && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
          {notice}
        </div>
      )}
      <div className="card p-4 sm:p-6">
        <LogForm
          mode="create"
          initial={initial}
          profiles={lookups.profiles}
          cases={lookups.cases}
          completeEventId={completeEventId}
          cancelHref={cancelHref}
        />
      </div>
    </div>
  )
}
