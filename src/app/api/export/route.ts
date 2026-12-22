import { getSession } from '@/lib/auth'
import { csvResponse, toCsv } from '@/lib/csv'
import { fetchCaseLites, fetchTraps, fetchProfiles } from '@/lib/queries'
import {
  avgDays,
  fmtDateTimeCsv,
  isValidMonthKey,
  monthRange,
} from '@/lib/format'
import {
  CASE_STATUSES,
  CATEGORIES,
  CHANNELS,
  LOG_STATUSES,
  TRAP_STATUSES,
  type ContactLog,
  type TnrCase,
  type Trap,
} from '@/lib/types'

export const dynamic = 'force-dynamic'

function jsonError(message: string, status: number): Response {
  return Response.json({ ok: false, error: message }, { status })
}

export async function GET(request: Request) {
  const session = await getSession()
  if (!session.user || !session.profile || !session.profile.active) {
    return jsonError('로그인이 필요합니다.', 401)
  }
  const { supabase, profile } = session

  const url = new URL(request.url)
  const type = url.searchParams.get('type') ?? ''
  const monthParam = url.searchParams.get('month') ?? ''
  const month = isValidMonthKey(monthParam) ? monthParam : null
  const range = month ? monthRange(month) : null

  // ---------- 연락 일지 ----------
  if (type === 'logs') {
    let q = supabase
      .from('contact_logs')
      .select('*')
      .is('deleted_at', null)
      .order('occurred_at', { ascending: false })
      .limit(5000)
    if (range) q = q.gte('occurred_at', range.start).lt('occurred_at', range.end)
    const [{ data, error }, profiles, cases] = await Promise.all([q, fetchProfiles(), fetchCaseLites()])
    if (error) return jsonError(error.message, 400)

    const logs = (data ?? []) as ContactLog[]
    const profileMap = new Map(profiles.map((p) => [p.id, p.name]))
    const caseMap = new Map(cases.map((c) => [c.id, c]))

    const csv = toCsv(
      [
        '발생일시',
        '구분',
        '채널',
        '분류',
        '이름',
        '연락처',
        '내용',
        '처리상태',
        '담당자',
        '연결 TNR 관리번호',
        '연결 TNR 현장',
        '후속 예정일시',
        '후속 완료',
        '작성일시',
      ],
      logs.map((l) => {
        const c = l.case_id ? caseMap.get(l.case_id) : undefined
        return [
          fmtDateTimeCsv(l.occurred_at),
          l.direction,
          l.channel,
          l.category,
          l.contact_name ?? '',
          l.contact_phone ?? '',
          l.content,
          l.status,
          l.assignee_id ? profileMap.get(l.assignee_id) ?? '' : '',
          c?.case_no ?? '',
          c?.site_name ?? '',
          l.follow_up_at ? fmtDateTimeCsv(l.follow_up_at) : '',
          l.follow_up_done ? 'Y' : l.follow_up_at ? 'N' : '',
          fmtDateTimeCsv(l.created_at),
        ]
      }),
    )
    return csvResponse(csv, `logs${month ? `-${month}` : ''}.csv`)
  }

  // ---------- TNR 건 ----------
  if (type === 'tnr') {
    let q = supabase
      .from('tnr_cases')
      .select('*')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(5000)
    if (range) q = q.gte('created_at', range.start).lt('created_at', range.end)
    const [{ data, error }, profiles, traps, hospitalsRes] = await Promise.all([
      q,
      fetchProfiles(),
      fetchTraps(),
      supabase.from('hospitals').select('id, name'),
    ])
    if (error) return jsonError(error.message, 400)

    const cases = (data ?? []) as TnrCase[]
    const profileMap = new Map(profiles.map((p) => [p.id, p.name]))
    const trapMap = new Map(traps.map((t) => [t.id, t.code]))
    const hospitalMap = new Map(
      ((hospitalsRes.data ?? []) as { id: string; name: string }[]).map((h) => [h.id, h.name]),
    )

    const csv = toCsv(
      [
        '관리번호',
        '현장명',
        '주소',
        '신고자',
        '신고자 연락처',
        '고양이 특징',
        '예상 마릿수',
        '상태',
        '담당자',
        '포획틀',
        '병원',
        '설치 예정',
        '설치 완료',
        '포획',
        '병원 이송',
        '수술 예정',
        '수술 완료',
        '성별',
        '중성화',
        '귀 표식',
        '방사 예정',
        '방사 완료',
        '방사 장소',
        '포획틀 회수',
        '종결 사유',
        '메모',
        '등록일시',
        '종결일시',
      ],
      cases.map((c) => [
        c.case_no,
        c.site_name,
        c.address ?? '',
        c.reporter_name ?? '',
        c.reporter_phone ?? '',
        c.cat_desc ?? '',
        c.expected_count ?? '',
        c.status,
        c.assignee_id ? profileMap.get(c.assignee_id) ?? '' : '',
        c.trap_id ? trapMap.get(c.trap_id) ?? '' : '',
        c.hospital_id ? hospitalMap.get(c.hospital_id) ?? '' : '',
        fmtDateTimeCsv(c.planned_install_at),
        fmtDateTimeCsv(c.installed_at),
        fmtDateTimeCsv(c.caught_at),
        fmtDateTimeCsv(c.delivered_at),
        fmtDateTimeCsv(c.surgery_planned_at),
        fmtDateTimeCsv(c.surgery_at),
        c.cat_sex ?? '',
        c.neutered == null ? '' : c.neutered ? 'Y' : 'N',
        c.ear_tipped == null ? '' : c.ear_tipped ? 'Y' : 'N',
        fmtDateTimeCsv(c.release_planned_at),
        fmtDateTimeCsv(c.released_at),
        c.release_place ?? '',
        fmtDateTimeCsv(c.trap_recovered_at),
        c.close_reason ?? '',
        c.notes ?? '',
        fmtDateTimeCsv(c.created_at),
        fmtDateTimeCsv(c.closed_at),
      ]),
    )
    return csvResponse(csv, `tnr-cases${month ? `-${month}` : ''}.csv`)
  }

  // ---------- 포획틀 ----------
  if (type === 'traps') {
    const [traps, cases] = await Promise.all([fetchTraps(), fetchCaseLites()])
    const caseMap = new Map(cases.map((c) => [c.id, c]))
    const csv = toCsv(
      [
        '관리번호',
        '별칭',
        '규격',
        '구매일',
        '상태',
        '현재 위치',
        '연결 TNR 관리번호',
        '연결 TNR 현장',
        '마지막 세척',
        '마지막 점검',
        '마지막 상태 변경',
        '메모',
        '등록일시',
      ],
      traps.map((t: Trap) => {
        const c = t.current_case_id ? caseMap.get(t.current_case_id) : undefined
        return [
          t.code,
          t.alias ?? '',
          t.spec ?? '',
          t.purchased_on ?? '',
          t.status,
          t.current_location ?? '',
          c?.case_no ?? '',
          c?.site_name ?? '',
          fmtDateTimeCsv(t.last_cleaned_at),
          fmtDateTimeCsv(t.last_checked_at),
          fmtDateTimeCsv(t.last_changed_at),
          t.memo ?? '',
          fmtDateTimeCsv(t.created_at),
        ]
      }),
    )
    return csvResponse(csv, 'traps.csv')
  }

  // ---------- 월간 요약 ----------
  if (type === 'summary') {
    if (!range || !month) return jsonError('month 파라미터(YYYY-MM)가 필요합니다.', 400)

    const [logsRes, createdRes, caughtRes, releasedRes, traps] = await Promise.all([
      supabase
        .from('contact_logs')
        .select('id, channel, category, status, case_id')
        .is('deleted_at', null)
        .gte('occurred_at', range.start)
        .lt('occurred_at', range.end)
        .limit(5000),
      supabase
        .from('tnr_cases')
        .select('*')
        .is('deleted_at', null)
        .gte('created_at', range.start)
        .lt('created_at', range.end)
        .limit(2000),
      supabase
        .from('tnr_cases')
        .select('installed_at, caught_at')
        .is('deleted_at', null)
        .not('caught_at', 'is', null)
        .gte('caught_at', range.start)
        .lt('caught_at', range.end)
        .limit(2000),
      supabase
        .from('tnr_cases')
        .select('installed_at, released_at')
        .is('deleted_at', null)
        .not('released_at', 'is', null)
        .gte('released_at', range.start)
        .lt('released_at', range.end)
        .limit(2000),
      fetchTraps(),
    ])

    const logs = (logsRes.data ?? []) as { channel: string; category: string; status: string; case_id: string | null }[]
    const created = (createdRes.data ?? []) as TnrCase[]
    const caught = (caughtRes.data ?? []) as { installed_at: string | null; caught_at: string | null }[]
    const released = (releasedRes.data ?? []) as { installed_at: string | null; released_at: string | null }[]

    const rows: (string | number)[][] = []
    rows.push(['기준', '대상 월', range.label])
    rows.push(['기준', '추출 시각(KST)', fmtDateTimeCsv(new Date())])

    rows.push(['연락 일지', '전체', logs.length])
    for (const s of LOG_STATUSES) rows.push(['연락 일지', `상태: ${s}`, logs.filter((l) => l.status === s).length])
    rows.push(['연락 일지', 'TNR 건 연결', logs.filter((l) => l.case_id).length])
    for (const ch of CHANNELS) rows.push(['연락 일지', `채널: ${ch}`, logs.filter((l) => l.channel === ch).length])
    for (const cat of CATEGORIES) rows.push(['연락 일지', `분류: ${cat}`, logs.filter((l) => l.category === cat).length])

    rows.push(['TNR 건', '신규 등록', created.length])
    for (const s of CASE_STATUSES) {
      rows.push(['TNR 건', `상태: ${s}`, created.filter((c) => c.status === s).length])
    }
    const base = created.filter((c) => c.status !== '취소')
    const caughtCount = base.filter((c) => !!c.caught_at).length
    rows.push([
      'TNR 건',
      '포획 성공률(%)',
      base.length > 0 ? Math.round((caughtCount / base.length) * 100) : '',
    ])
    const avgCatch = avgDays(
      caught
        .filter((c) => c.installed_at && c.caught_at)
        .map((c) => ({ from: c.installed_at as string, to: c.caught_at as string })),
    )
    const avgRelease = avgDays(
      released
        .filter((c) => c.installed_at && c.released_at)
        .map((c) => ({ from: c.installed_at as string, to: c.released_at as string })),
    )
    rows.push(['TNR 건', '평균 설치→포획(일)', avgCatch ?? ''])
    rows.push(['TNR 건', '평균 설치→방사(일)', avgRelease ?? ''])

    rows.push(['포획틀', '전체(미삭제)', traps.length])
    for (const s of TRAP_STATUSES) {
      rows.push(['포획틀', `상태: ${s}`, traps.filter((t) => t.status === s).length])
    }
    const usable = traps.filter((t) => t.status !== '분실' && t.status !== '폐기').length
    const active =
      traps.filter((t) => t.status === '설치됨' || t.status === '회수·운반 중' || t.status === '병원 보관').length
    rows.push(['포획틀', '가동률(%)', usable > 0 ? Math.round((active / usable) * 100) : ''])

    const csv = toCsv(['구분', '항목', '값'], rows)
    return csvResponse(csv, `summary-${month}.csv`)
  }

  // ---------- 감사 로그 (관리자 전용) ----------
  if (type === 'audit') {
    if (profile.role !== 'admin') return jsonError('관리자만 내려받을 수 있습니다.', 403)
    const { data, error } = await supabase
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5000)
    if (error) return jsonError(error.message, 400)
    const profiles = await fetchProfiles()
    const profileMap = new Map(profiles.map((p) => [p.id, p.name]))
    const audits = (data ?? []) as {
      created_at: string
      actor_id: string | null
      table_name: string
      action: string
      summary: string | null
      record_id: string | null
    }[]
    const csv = toCsv(
      ['일시', '처리자', '대상', '작업', '요약', '레코드 ID'],
      audits.map((a) => [
        fmtDateTimeCsv(a.created_at),
        a.actor_id ? profileMap.get(a.actor_id) ?? '알 수 없음' : '시스템',
        a.table_name,
        a.action,
        a.summary ?? '',
        a.record_id ?? '',
      ]),
    )
    return csvResponse(csv, 'audit-logs.csv')
  }

  return jsonError('type 파라미터가 올바르지 않습니다. (logs | tnr | traps | summary | audit)', 400)
}
