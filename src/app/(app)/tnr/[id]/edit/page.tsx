import Link from 'next/link'
import { notFound } from 'next/navigation'
import { requireProfile } from '@/lib/auth'
import { fetchLookups } from '@/lib/queries'
import { CaseForm, type CaseFormValues } from '@/components/CaseForm'
import { PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icons'
import { kstInputValue } from '@/lib/format'
import type { TnrCase } from '@/lib/types'

export const metadata = { title: 'TNR 건 수정' }

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function EditCasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!UUID_RE.test(id)) notFound()

  const { supabase } = await requireProfile()
  const [caseRes, lookups] = await Promise.all([
    supabase.from('tnr_cases').select('*').eq('id', id).is('deleted_at', null).maybeSingle(),
    fetchLookups(),
  ])
  const c = caseRes.data as TnrCase | null
  if (!c) notFound()

  const initial: CaseFormValues = {
    site_name: c.site_name,
    address: c.address ?? '',
    reporter_name: c.reporter_name ?? '',
    reporter_phone: c.reporter_phone ?? '',
    cat_desc: c.cat_desc ?? '',
    expected_count: c.expected_count != null ? String(c.expected_count) : '',
    assignee_id: c.assignee_id ?? '',
    planned_install_at: c.planned_install_at ? kstInputValue(c.planned_install_at) : '',
    notes: c.notes ?? '',
  }

  const isPlanned = c.status === '설치 예정'

  return (
    <div className="mx-auto max-w-2xl">
      <div className="no-print mb-3">
        <Link href={`/tnr/${c.id}`} className="btn btn-ghost btn-sm -ml-2">
          <Icon name="chevronLeft" className="h-4 w-4" />
          TNR 건으로
        </Link>
      </div>
      <PageHeader
        title="TNR 건 정보 수정"
        subtitle={`${c.case_no} · ${c.status} 상태는 단계 버튼으로만 바뀝니다.`}
      />
      <div className="card p-4 sm:p-6">
        <CaseForm
          mode="edit"
          caseId={c.id}
          initial={initial}
          profiles={lookups.profiles}
          cancelHref={`/tnr/${c.id}`}
          plannedRequired={isPlanned}
          plannedHint={
            isPlanned
              ? '변경하면 자동으로 잡힌 ‘포획틀 설치’ 일정도 함께 바뀝니다.'
              : '현재 상태에서는 설치 예정 일시를 바꿔도 일정에 반영되지 않습니다. (설치 예정 상태에서만 반영)'
          }
        />
      </div>
    </div>
  )
}
