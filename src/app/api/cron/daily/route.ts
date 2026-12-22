import { createAdminClient } from '@/lib/supabase/admin'
import { DEFAULT_SETTINGS } from '@/lib/constants'
import {
  addDaysKey,
  elapsedText,
  fmtDateFullKey,
  fmtDateTime,
  fmtTime,
  kstDateKey,
  kstDayRange,
} from '@/lib/format'
import type { AppEvent, AppSettings, Profile } from '@/lib/types'

export const dynamic = 'force-dynamic'

function json(body: Record<string, unknown>, status = 200): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

type TrapRow = {
  code: string
  status: string
  last_changed_at: string
  current_location: string | null
}

/**
 * 매일 아침 요약 (Vercel Cron → UTC 23:00 = KST 08:00)
 * - CRON_SECRET 이 설정되어 있으면 Authorization: Bearer <CRON_SECRET> 를 확인합니다.
 * - RESEND_API_KEY / MAIL_FROM 이 있으면 활성 직원 이메일로 요약을 발송합니다.
 */
export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret) {
    return json({ ok: false, error: 'CRON_SECRET 이 설정되지 않았습니다.' }, 503)
  }
  const auth = request.headers.get('authorization') ?? ''
  if (auth !== `Bearer ${cronSecret}`) {
    return json({ ok: false, error: '인증이 필요합니다.' }, 401)
  }

  const admin = createAdminClient()
  if (!admin) {
    return json({ ok: false, error: 'SUPABASE_SERVICE_ROLE_KEY 가 설정되지 않았습니다.' }, 503)
  }

  const now = new Date()
  const nowIso = now.toISOString()
  const todayKey = kstDateKey(now)
  const range = kstDayRange(todayKey)
  const tomorrowRange = kstDayRange(addDaysKey(todayKey, 1))

  const [settingsRes, profilesRes, overdueRes, todayRes, tomorrowRes, trapsRes, unresolvedRes, openCasesRes] =
    await Promise.all([
      admin.from('app_settings').select('*').eq('id', 1).maybeSingle(),
      admin.from('profiles').select('*').eq('active', true).order('created_at', { ascending: true }),
      admin
        .from('events')
        .select('*')
        .eq('status', '예정')
        .lt('starts_at', nowIso)
        .order('starts_at', { ascending: true })
        .limit(20),
      admin
        .from('events')
        .select('*')
        .eq('status', '예정')
        .gte('starts_at', range.start)
        .lt('starts_at', range.end)
        .order('starts_at', { ascending: true })
        .limit(50),
      admin
        .from('events')
        .select('*')
        .eq('status', '예정')
        .gte('starts_at', tomorrowRange.start)
        .lt('starts_at', tomorrowRange.end)
        .order('starts_at', { ascending: true })
        .limit(50),
      admin
        .from('traps')
        .select('code, status, last_changed_at, current_location')
        .is('deleted_at', null)
        .in('status', ['설치됨', '회수·운반 중'])
        .order('last_changed_at', { ascending: true })
        .limit(50),
      admin
        .from('contact_logs')
        .select('id', { count: 'exact', head: true })
        .is('deleted_at', null)
        .eq('status', '미처리'),
      admin
        .from('tnr_cases')
        .select('id', { count: 'exact', head: true })
        .is('deleted_at', null)
        .is('closed_at', null),
    ])

  const settings: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...((settingsRes.data as Partial<AppSettings> | null) ?? {}),
  } as AppSettings
  const profiles = (profilesRes.data ?? []) as Profile[]
  const profileMap = new Map(profiles.map((p) => [p.id, p.name]))

  const overdue = (overdueRes.data ?? []) as AppEvent[]
  const todayEvents = (todayRes.data ?? []) as AppEvent[]
  // 기한 지남은 따로 강조하므로 오늘 목록에서는 겹치지 않게 제외
  const todayUpcoming = todayEvents.filter((e) => e.starts_at >= nowIso)
  const tomorrowEvents = (tomorrowRes.data ?? []) as AppEvent[]
  const activeTraps = (trapsRes.data ?? []) as TrapRow[]
  const staleTraps = activeTraps.filter(
    (t) => now.getTime() - new Date(t.last_changed_at).getTime() >= 24 * 60 * 60 * 1000,
  )
  const unresolvedCount = unresolvedRes.count ?? 0
  const openCasesCount = openCasesRes.count ?? 0

  // ---------- 이메일 본문 ----------
  const dateLabel = fmtDateFullKey(todayKey)
  const subject = `[TNR 일지] ${settings.org_name} 오늘의 요약 · ${dateLabel}`

  const line = (e: AppEvent) =>
    `- ${fmtTime(e.starts_at)} ${e.title}${e.assignee_id && profileMap.get(e.assignee_id) ? ` (${profileMap.get(e.assignee_id)})` : ''}`

  const textLines: string[] = [
    `${dateLabel} ${settings.org_name} 아침 요약입니다.`,
    '',
    `■ 기한 지남 ${overdue.length}건`,
    ...(overdue.length > 0 ? overdue.map(line) : ['- 없음']),
    '',
    `■ 오늘 남은 일정 ${todayUpcoming.length}건`,
    ...(todayUpcoming.length > 0 ? todayUpcoming.map(line) : ['- 없음']),
    '',
    `■ 내일 일정 ${tomorrowEvents.length}건`,
    ...(tomorrowEvents.length > 0 ? tomorrowEvents.map(line) : ['- 없음']),
    '',
    `■ 설치 중 포획틀 ${activeTraps.length}대 (24시간 이상 변동 없음 ${staleTraps.length}대)`,
    ...(activeTraps.length > 0
      ? activeTraps.map(
          (t) =>
            `- ${t.code} · ${t.status} · ${t.current_location ?? '위치 미입력'} · ${elapsedText(t.last_changed_at, now)}째`,
        )
      : ['- 없음']),
    '',
    '■ 처리 대기',
    `- 미처리 연락 일지 ${unresolvedCount}건`,
    `- 진행 중 TNR 건 ${openCasesCount}건`,
    '',
    '앱에서 자세히 확인하세요.',
  ]
  const text = textLines.join('\n')

  const section = (title: string, color: string, items: string[]) =>
    `<h3 style="margin:18px 0 6px;font-size:15px;color:${color}">${esc(title)}</h3>` +
    (items.length > 0
      ? `<ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.7;color:#1e293b">${items
          .map((i) => `<li>${esc(i)}</li>`)
          .join('')}</ul>`
      : '<p style="margin:0;font-size:14px;color:#64748b">없음</p>')

  const html = `<!doctype html><html lang="ko"><body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Apple SD Gothic Neo','Malgun Gothic',sans-serif">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;padding:24px">
    <p style="margin:0;font-size:13px;font-weight:700;color:#047857">${esc(settings.org_name)} · TNR 일지</p>
    <h2 style="margin:6px 0 0;font-size:20px;color:#0f172a">${esc(dateLabel)} 아침 요약</h2>
    ${section(`기한 지남 ${overdue.length}건`, '#be123c', overdue.map((e) => `${fmtDateTime(e.starts_at)} ${e.title}`))}
    ${section(`오늘 남은 일정 ${todayUpcoming.length}건`, '#0f172a', todayUpcoming.map((e) => `${fmtTime(e.starts_at)} ${e.title}`))}
    ${section(`내일 일정 ${tomorrowEvents.length}건`, '#475569', tomorrowEvents.map((e) => `${fmtTime(e.starts_at)} ${e.title}`))}
    ${section(
      `설치 중 포획틀 ${activeTraps.length}대 (24시간 이상 변동 없음 ${staleTraps.length}대)`,
      '#1d4ed8',
      activeTraps.map((t) => `${t.code} · ${t.status} · ${t.current_location ?? '위치 미입력'} · ${elapsedText(t.last_changed_at, now)}째`),
    )}
    ${section('처리 대기', '#b45309', [`미처리 연락 일지 ${unresolvedCount}건`, `진행 중 TNR 건 ${openCasesCount}건`])}
    <p style="margin:20px 0 0;font-size:12px;color:#94a3b8">이 메일은 TNR 일지 앱의 매일 아침 요약 기능으로 자동 발송되었습니다.</p>
  </div>
</body></html>`

  // ---------- 이메일 발송 (선택) ----------
  const recipients = profiles.map((p) => p.email).filter((e): e is string => Boolean(e && e.includes('@')))
  const resendKey = process.env.RESEND_API_KEY
  const mailFrom = process.env.MAIL_FROM
  let emailed = false
  let emailError: string | null = null
  let emailSkipped: string | null = null

  if (!resendKey || !mailFrom) {
    emailSkipped = 'RESEND_API_KEY 또는 MAIL_FROM 미설정'
  } else if (recipients.length === 0) {
    emailSkipped = '활성 직원의 이메일이 없습니다.'
  } else {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: mailFrom,
          to: recipients,
          subject,
          text,
          html,
        }),
      })
      if (res.ok) {
        emailed = true
      } else {
        const body = await res.text().catch(() => '')
        emailError = `Resend 오류 (${res.status}): ${body.slice(0, 300)}`
      }
    } catch (e) {
      emailError = e instanceof Error ? e.message : '이메일 발송 중 오류'
    }
  }

  return json({
    ok: true,
    date: todayKey,
    summary: {
      overdue: overdue.length,
      todayUpcoming: todayUpcoming.length,
      tomorrow: tomorrowEvents.length,
      activeTraps: activeTraps.length,
      staleTraps: staleTraps.length,
      unresolvedLogs: unresolvedCount,
      openCases: openCasesCount,
    },
    email: {
      sent: emailed,
      recipients: recipients.length,
      skipped: emailSkipped,
      error: emailError,
    },
  })
}
