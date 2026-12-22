import Link from 'next/link'
import { requireProfile } from '@/lib/auth'
import { fetchLookups } from '@/lib/queries'
import { CaseForm, EMPTY_CASE_VALUES, type CaseFormValues } from '@/components/CaseForm'
import { PageHeader } from '@/components/ui'
import { Icon } from '@/components/Icons'
import { addDaysKey, formatPhone, todayKeyKst } from '@/lib/format'
import type { ContactLog, TnrCase } from '@/lib/types'

export const metadata = { title: '새 TNR 건' }

type SP = Record<string, string | string[] | undefined>

function pick(v: string | string[] | undefined): string {
  return typeof v === 'string' ? v : ''
}

export default async function NewCasePage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams
  const { supabase, profile } = await requireProfile()
  // 조건부 조회(일지에서 만들기·복사)와 병렬로 진행하고 렌더 직전에 기다립니다.
  const lookupsPromise = fetchLookups()

  const defaultPlanned = `${addDaysKey(todayKeyKst(), 1)}T10:00`
  const initial: CaseFormValues = {
    ...EMPTY_CASE_VALUES,
    planned_install_at: defaultPlanned,
    assignee_id: profile.id,
  }

  let heading = '새 TNR 건 등록'
  let subtitle = '현장 정보를 등록하면 설치 일정과 미포획 철수 기한이 자동으로 잡힙니다.'
  let notice: string | null = null
  let sourceLogId: string | null = null
  let cancelHref = '/tnr'

  // ---------- 일지에서 TNR 건 만들기 ----------
  const fromLog = pick(sp.from_log)
  if (fromLog) {
    const { data } = await supabase
      .from('contact_logs')
      .select('*')
      .eq('id', fromLog)
      .is('deleted_at', null)
      .maybeSingle()
    const log = data as ContactLog | null
    if (log) {
      sourceLogId = log.id
      initial.reporter_name = log.contact_name ?? ''
      initial.reporter_phone = log.contact_phone ? formatPhone(log.contact_phone) : ''
      initial.cat_desc = log.content.trim().slice(0, 200)
      initial.assignee_id = log.assignee_id ?? profile.id
      if (log.case_id) {
        notice = '이 일지는 이미 다른 TNR 건에 연결되어 있습니다. 새로 만들면 새 TNR 건으로 연결이 옮겨집니다.'
      } else {
        notice = '일지의 이름·연락처·내용을 가져왔습니다. 현장명과 설치 예정 일시를 확인해 주세요.'
      }
      heading = '일지에서 TNR 건 만들기'
      subtitle = '등록하면 일지가 새 TNR 건에 연결되고 처리 상태가 ‘처리중’으로 바뀝니다.'
      cancelHref = `/logs/${log.id}`
    }
  }

  // ---------- 같은 현장에 추가 (기존 건 복사) ----------
  const copyId = pick(sp.copy)
  if (!fromLog && copyId) {
    const { data } = await supabase
      .from('tnr_cases')
      .select('*')
      .eq('id', copyId)
      .is('deleted_at', null)
      .maybeSingle()
    const c = data as TnrCase | null
    if (c) {
      initial.site_name = c.site_name
      initial.address = c.address ?? ''
      initial.reporter_name = c.reporter_name ?? ''
      initial.reporter_phone = c.reporter_phone ?? ''
      initial.cat_desc = c.cat_desc ?? ''
      initial.expected_count = c.expected_count != null ? String(c.expected_count) : ''
      initial.assignee_id = c.assignee_id ?? profile.id
      initial.notes = c.notes ?? ''
      heading = '같은 현장에 새 TNR 건 등록'
      subtitle = `${c.case_no} · ${c.site_name}의 현장 정보를 가져왔습니다. (한 건에 고양이 한 마리 기준)`
      cancelHref = `/tnr/${c.id}`
    }
  }

  const lookups = await lookupsPromise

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
        <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-sm leading-relaxed text-sky-900">
          {notice}
        </div>
      )}

      <div className="card p-4 sm:p-6">
        <CaseForm
          mode="create"
          initial={initial}
          profiles={lookups.profiles}
          defaultAssigneeId={profile.id}
          cancelHref={cancelHref}
          sourceLogId={sourceLogId}
        />
      </div>
    </div>
  )
}
