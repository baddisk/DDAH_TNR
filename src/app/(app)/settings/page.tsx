import Link from 'next/link'
import { requireProfile } from '@/lib/auth'
import { fetchAllHospitals, fetchProfiles, fetchSettings } from '@/lib/queries'
import { isServiceRoleConfigured } from '@/lib/supabase/admin'
import { fmtDateFull, fmtDateTime } from '@/lib/format'
import type { AuditLog, Hospital, Profile } from '@/lib/types'
import { Icon } from '@/components/Icons'
import { Avatar, Badge, PageHeader } from '@/components/ui'
import { NameForm } from './NameForm'
import { RulesForm } from './RulesForm'
import { HospitalManager } from './HospitalManager'
import { StaffManager } from './StaffManager'

export const metadata = { title: '설정' }

const TABLE_LABEL: Record<string, string> = {
  contact_logs: '연락 일지',
  tnr_cases: 'TNR 건',
  traps: '포획틀',
  hospitals: '병원',
}

const ACTION_LABEL: Record<string, string> = {
  insert: '등록',
  update: '수정',
  delete: '삭제',
}

function EnvBadge({ on, label }: { on: boolean; label: string }) {
  return (
    <Badge className={on ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-slate-100 text-slate-500 ring-slate-200'}>
      <span className={`h-1.5 w-1.5 rounded-full ${on ? 'bg-emerald-500' : 'bg-slate-400'}`} />
      {label}: {on ? '설정됨' : '미설정'}
    </Badge>
  )
}

export default async function SettingsPage() {
  const { supabase, profile, user } = await requireProfile()
  const isAdmin = profile.role === 'admin'

  const [settings, profiles, allHospitals, auditsRes] = await Promise.all([
    fetchSettings(),
    fetchProfiles(),
    fetchAllHospitals(),
    isAdmin
      ? supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(50)
      : Promise.resolve({ data: [] as AuditLog[], error: null }),
  ])
  const audits = (auditsRes.data ?? []) as AuditLog[]

  const hospitals = allHospitals.filter((h) => !h.deleted_at)
  const profileMap = new Map(profiles.map((p) => [p.id, p.name]))

  const serviceRoleOn = isServiceRoleConfigured()
  const cronSecretOn = Boolean(process.env.CRON_SECRET)
  const resendOn = Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM)

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="설정" subtitle="내 계정과 (관리자) 직원·병원·기본 규칙, 자료 내보내기를 관리합니다." />

      <div className="grid gap-5 lg:grid-cols-3">
        {/* ================= 왼쪽 ================= */}
        <div className="min-w-0 space-y-5 lg:col-span-2">
          {/* ---------- 내 계정 ---------- */}
          <section className="card overflow-hidden">
            <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
                <Icon name="user" className="h-[18px] w-[18px] text-emerald-600" />
                내 계정
              </h2>
            </div>
            <div className="space-y-4 p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 px-3.5 py-3">
                <Avatar name={profile.name} className="h-11 w-11 text-base" />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-slate-900">
                    {profile.name}
                    <Badge
                      className={
                        isAdmin
                          ? 'bg-violet-50 text-violet-700 ring-violet-200'
                          : 'bg-slate-100 text-slate-600 ring-slate-200'
                      }
                    >
                      {isAdmin ? '관리자' : '직원'}
                    </Badge>
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">{user.email ?? profile.email ?? '이메일 없음'}</p>
                </div>
                <p className="text-[11px] text-slate-400">{fmtDateFull(profile.created_at)} 합류</p>
              </div>
              <NameForm initialName={profile.name} />
              <p className="text-xs leading-relaxed text-slate-500">
                비밀번호를 바꾸려면 로그아웃 후 로그인 화면의{' '}
                <Link href="/forgot-password" className="font-semibold text-emerald-700 underline underline-offset-2">
                  비밀번호 찾기
                </Link>
                로 재설정 메일을 받아 진행하세요. (Supabase 무료 플랜의 기본 메일 발송을 사용합니다)
              </p>
            </div>
          </section>

          {isAdmin && (
            <>
              {/* ---------- 직원 관리 ---------- */}
              <section className="card overflow-hidden">
                <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5">
                  <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
                    <Icon name="user" className="h-[18px] w-[18px] text-emerald-600" />
                    직원 관리
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
                      {profiles.filter((p) => p.active).length}명 활성
                    </span>
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    권한(관리자/직원)과 활성 상태를 바꿀 수 있습니다. 비활성 계정은 로그인해도 사용할 수 없습니다.
                  </p>
                </div>
                <div className="p-4 sm:p-5">
                  <StaffManager
                    staff={profiles as Profile[]}
                    currentUserId={profile.id}
                    serviceRoleConfigured={serviceRoleOn}
                  />
                </div>
              </section>

              {/* ---------- 병원 관리 ---------- */}
              <section className="card overflow-hidden">
                <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5">
                  <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
                    <Icon name="hospital" className="h-[18px] w-[18px] text-emerald-600" />
                    병원 관리
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
                      {hospitals.length}곳
                    </span>
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    TNR ‘병원 이송 완료’ 기록에서 선택할 수 있는 병원입니다. 병원별 포획틀 보관 기본값을 정해 두세요.
                  </p>
                </div>
                <div className="p-4 sm:p-5">
                  <HospitalManager hospitals={hospitals as Hospital[]} />
                </div>
              </section>

              {/* ---------- 기본 규칙 ---------- */}
              <section className="card overflow-hidden">
                <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5">
                  <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
                    <Icon name="settings" className="h-[18px] w-[18px] text-emerald-600" />
                    기본 규칙
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    자동 일정(첫 점검·미포획 철수 기한·방사 예정)을 계산하는 기준입니다.
                  </p>
                </div>
                <div className="p-4 sm:p-5">
                  <RulesForm
                    initial={{
                      org_name: settings.org_name,
                      first_check_hours: settings.first_check_hours,
                      withdraw_days: settings.withdraw_days,
                      release_after_surgery_days: settings.release_after_surgery_days,
                      morning_summary_time: settings.morning_summary_time,
                    }}
                  />
                </div>
              </section>
            </>
          )}
        </div>

        {/* ================= 오른쪽 ================= */}
        <div className="min-w-0 space-y-5">
          {/* ---------- 내보내기 ---------- */}
          <section className="card overflow-hidden">
            <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
                <Icon name="download" className="h-[18px] w-[18px] text-emerald-600" />
                자료 내보내기 (CSV)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">Excel에서 바로 열리는 UTF-8(BOM) CSV입니다.</p>
            </div>
            <div className="space-y-2 p-4 sm:p-5">
              <a href="/api/export?type=logs" className="btn btn-secondary w-full justify-between">
                <span className="inline-flex items-center gap-2">
                  <Icon name="phone" className="h-4 w-4" />
                  전체 연락 일지
                </span>
                <Icon name="download" className="h-4 w-4" />
              </a>
              <a href="/api/export?type=tnr" className="btn btn-secondary w-full justify-between">
                <span className="inline-flex items-center gap-2">
                  <Icon name="paw" className="h-4 w-4" />
                  전체 TNR 건
                </span>
                <Icon name="download" className="h-4 w-4" />
              </a>
              <a href="/api/export?type=traps" className="btn btn-secondary w-full justify-between">
                <span className="inline-flex items-center gap-2">
                  <Icon name="inbox" className="h-4 w-4" />
                  포획틀 전체 현황
                </span>
                <Icon name="download" className="h-4 w-4" />
              </a>
              {isAdmin && (
                <a href="/api/export?type=audit" className="btn btn-secondary w-full justify-between">
                  <span className="inline-flex items-center gap-2">
                    <Icon name="clock" className="h-4 w-4" />
                    감사 로그 (관리자)
                  </span>
                  <Icon name="download" className="h-4 w-4" />
                </a>
              )}
              <Link href="/stats" className="btn btn-ghost w-full justify-between text-emerald-700">
                <span>월별 통계·요약 CSV</span>
                <Icon name="arrowRight" className="h-4 w-4" />
              </Link>
              <p className="pt-1 text-[11px] leading-relaxed text-slate-500">
                일지 CSV에는 연락처 전체 번호가 포함됩니다(내부 정리용). 목록 화면에서는 가운데 자리가 가려집니다.
              </p>
            </div>
          </section>

          {/* ---------- 아침 요약·자동화 ---------- */}
          <section className="card overflow-hidden">
            <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5">
              <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
                <Icon name="bell" className="h-[18px] w-[18px] text-emerald-600" />
                아침 요약·자동화
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                매일 아침 기한 지남·오늘 일정·설치 중 포획틀을 한 통으로 정리합니다.
              </p>
            </div>
            <div className="space-y-3 p-4 text-sm sm:p-5">
              <div className="rounded-xl bg-slate-50 px-3.5 py-3">
                <p className="text-[11px] font-bold text-slate-500">호출 주소</p>
                <p className="mt-0.5 break-all font-mono text-xs font-semibold text-slate-800">GET /api/cron/daily</p>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                  Vercel Cron 이 매일 UTC 23:00 (= KST 08:00) 에 호출합니다. 설정된 아침 요약 시각은{' '}
                  <b className="text-slate-700">{settings.morning_summary_time.slice(0, 5)}</b> 이며, 시각을 바꾸려면{' '}
                  <code className="rounded bg-slate-200/70 px-1">vercel.json</code> 의 schedule 도 함께 바꿔 주세요.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <EnvBadge on={serviceRoleOn} label="Service Role Key" />
                <EnvBadge on={cronSecretOn} label="CRON_SECRET" />
                <EnvBadge on={resendOn} label="Resend 메일" />
              </div>
              <ul className="space-y-1.5 text-xs leading-relaxed text-slate-600">
                <li>
                  <b className="text-slate-800">CRON_SECRET</b> — Vercel 환경변수에 임의의 긴 문자열로 설정하면 Cron 외의
                  호출을 차단합니다. (필수)
                </li>
                <li>
                  <b className="text-slate-800">Service Role Key</b> — 로그인 세션 없이 요약을 만들고, 앱에서 직원 계정을
                  추가할 때 필요합니다.
                </li>
                <li>
                  <b className="text-slate-800">Resend</b> — <code className="rounded bg-slate-100 px-1">RESEND_API_KEY</code>{' '}
                  와 <code className="rounded bg-slate-100 px-1">MAIL_FROM</code> 을 설정하면 활성 직원 이메일로 발송합니다.
                  비워 두면 발송을 건너뛰고 앱 안 알림만 동작합니다. (무료 발신 주소 onboarding@resend.dev 는 Resend 가입
                  이메일로만 발송됩니다)
                </li>
              </ul>
            </div>
          </section>
        </div>
      </div>

      {/* ---------- 감사 로그 ---------- */}
      {isAdmin && (
        <section className="card mt-5 overflow-hidden">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
            <div>
              <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
                <Icon name="clock" className="h-[18px] w-[18px] text-emerald-600" />
                최근 변경 이력 (감사 로그)
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
                  최근 {audits.length}건
                </span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                일지·TNR 건·포획틀·병원의 등록/수정/삭제 기록입니다. 관리자만 볼 수 있습니다.
              </p>
            </div>
            <a href="/api/export?type=audit" className="btn btn-secondary btn-sm shrink-0">
              <Icon name="download" className="h-4 w-4" />
              CSV
            </a>
          </div>
          {audits.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-500 sm:px-5">아직 기록된 변경 이력이 없습니다.</p>
          ) : (
            <ul className="max-h-[420px] overflow-y-auto">
              {audits.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-100 px-4 py-2.5 text-sm last:border-0 sm:px-5"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                    <Badge
                      className={
                        a.action === 'insert'
                          ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                          : a.action === 'delete'
                            ? 'bg-rose-50 text-rose-700 ring-rose-200'
                            : 'bg-amber-50 text-amber-800 ring-amber-200'
                      }
                    >
                      {ACTION_LABEL[a.action] ?? a.action}
                    </Badge>
                    <span className="font-semibold text-slate-700">{TABLE_LABEL[a.table_name] ?? a.table_name}</span>
                    {a.summary && <span className="truncate text-xs text-slate-500">· {a.summary}</span>}
                  </div>
                  <span className="shrink-0 text-xs text-slate-500">
                    {a.actor_id ? profileMap.get(a.actor_id) ?? '알 수 없음' : '시스템'} · {fmtDateTime(a.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  )
}
