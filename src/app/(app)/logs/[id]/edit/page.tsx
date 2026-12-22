import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireProfile } from '@/lib/auth'
import { fetchLookups } from '@/lib/queries'
import { LogForm, type LogFormInitial } from '@/components/LogForm'
import { PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icons'
import { kstInputValue } from '@/lib/format'
import type { AppEvent, ContactLog } from '@/lib/types'

export const metadata = { title: '일지 수정' }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function EditLogPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID_RE.test(id)) notFound()

  const { supabase } = await requireProfile()
  const [logRes, lookups] = await Promise.all([
    supabase.from('contact_logs').select('*').eq('id', id).is('deleted_at', null).maybeSingle(),
    fetchLookups(),
  ])
  const log = logRes.data as ContactLog | null
  if (!log) notFound()

  const { data: evData } = await supabase
    .from('events')
    .select('*')
    .eq('log_id', log.id)
    .eq('type', '후속 연락')
    .eq('status', '예정')
    .order('starts_at', { ascending: true })
    .limit(1)
  const pending = ((evData ?? []) as unknown as AppEvent[])[0] ?? null

  const initial: LogFormInitial = {
    occurred_at: kstInputValue(log.occurred_at),
    channel: log.channel,
    direction: log.direction,
    contact_name: log.contact_name ?? '',
    contact_phone: log.contact_phone ?? '',
    category: log.category,
    content: log.content,
    status: log.status,
    assignee_id: log.assignee_id ?? '',
    case_id: log.case_id ?? '',
    follow_up: !!pending,
    follow_up_at: pending ? kstInputValue(pending.starts_at) : '',
    follow_up_assignee_id: pending?.assignee_id ?? '',
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="no-print mb-3">
        <Link href={`/logs/${log.id}`} className="btn btn-ghost btn-sm -ml-2">
          <Icon name="chevronLeft" className="h-4 w-4" />
          일지 상세로
        </Link>
      </div>
      <PageHeader title="일지 수정" subtitle="후속 일정 토글을 끄고 저장하면 예정된 후속 일정이 취소됩니다." />
      <div className="card p-4 sm:p-6">
        <LogForm
          mode="edit"
          logId={log.id}
          initial={initial}
          profiles={lookups.profiles}
          cases={lookups.cases}
          cancelHref={`/logs/${log.id}`}
        />
      </div>
    </div>
  )
}
