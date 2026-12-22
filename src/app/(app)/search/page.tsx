import Link from 'next/link'
import { requireProfile } from '@/lib/auth'
import { fetchLookups, type Lookups } from '@/lib/queries'
import {
  fmtDateTime,
  maskPhone,
  phoneSearchDigits,
  sanitizeSearch,
} from '@/lib/format'
import type { ContactLog, TnrCase, Trap } from '@/lib/types'
import { Icon } from '@/components/Icons'
import {
  Avatar,
  CaseStatusBadge,
  EmptyState,
  LogStatusBadge,
  PageHeader,
  TrapStatusBadge,
} from '@/components/ui'

export const metadata = { title: '검색' }

type SP = Record<string, string | string[] | undefined>

function pick(v: string | string[] | undefined): string {
  return typeof v === 'string' ? v : ''
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams
  const { supabase } = await requireProfile()

  const rawQ = pick(sp.q).trim().slice(0, 80)
  const q = sanitizeSearch(rawQ)
  const digits = phoneSearchDigits(q)

  let logs: ContactLog[] = []
  let cases: TnrCase[] = []
  let traps: Trap[] = []
  let lookups: Lookups

  if (q) {
    const logParts = [`content.ilike.%${q}%`, `contact_name.ilike.%${q}%`]
    if (digits) logParts.push(`phone_digits.ilike.%${digits}%`)
    else if (/^[\d-]+$/.test(q)) logParts.push(`contact_phone.ilike.%${q}%`)

    const [lookupsRes, logsRes, casesRes, trapsRes] = await Promise.all([
      fetchLookups(),
      supabase
        .from('contact_logs')
        .select('*')
        .is('deleted_at', null)
        .or(logParts.join(','))
        .order('occurred_at', { ascending: false })
        .limit(30),
      supabase
        .from('tnr_cases')
        .select('*')
        .is('deleted_at', null)
        .or(
          [
            `site_name.ilike.%${q}%`,
            `address.ilike.%${q}%`,
            `case_no.ilike.%${q}%`,
            `reporter_name.ilike.%${q}%`,
            `reporter_phone.ilike.%${q}%`,
            `cat_desc.ilike.%${q}%`,
          ].join(','),
        )
        .order('created_at', { ascending: false })
        .limit(30),
      supabase
        .from('traps')
        .select('*')
        .is('deleted_at', null)
        .or(
          [
            `code.ilike.%${q}%`,
            `alias.ilike.%${q}%`,
            `memo.ilike.%${q}%`,
            `current_location.ilike.%${q}%`,
          ].join(','),
        )
        .order('code', { ascending: true })
        .limit(30),
    ])

    lookups = lookupsRes
    logs = (logsRes.data ?? []) as ContactLog[]
    cases = (casesRes.data ?? []) as TnrCase[]
    traps = (trapsRes.data ?? []) as Trap[]
  } else {
    lookups = await fetchLookups()
  }

  const profileMap = new Map(lookups.profiles.map((p) => [p.id, p]))
  const caseMap = new Map(lookups.cases.map((c) => [c.id, c]))
  const total = logs.length + cases.length + traps.length

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="통합 검색" subtitle="연락처·일지 내용·현장·관리번호·포획틀 코드를 한 번에 찾습니다." />

      <form method="get" action="/search" className="card mb-5 flex items-center gap-2 p-3 sm:p-4">
        <div className="relative min-w-0 flex-1">
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            name="q"
            defaultValue={rawQ}
            placeholder="예: ○○리, 010-1234, T-01, 마을회관"
            aria-label="검색어"
            maxLength={80}
            className="input !min-h-[46px] !py-2.5 !pl-10 text-[15px]"
          />
        </div>
        <button type="submit" className="btn btn-primary !min-h-[46px] shrink-0 px-4">
          검색
        </button>
      </form>

      {!q ? (
        <div className="card">
          <EmptyState
            icon="search"
            title="찾고 싶은 내용을 입력하세요"
            description="연락처 이름이나 전화번호 일부(숫자 3자리 이상), 일지 본문, TNR 현장명·주소·관리번호, 포획틀 코드·별칭으로 검색할 수 있습니다."
          />
        </div>
      ) : total === 0 ? (
        <div className="card">
          <EmptyState
            icon="search"
            title={`‘${rawQ}’에 대한 검색 결과가 없습니다`}
            description="검색어를 짧게 줄이거나, 다른 표현(현장 이름·관리번호·전화번호 숫자)으로 다시 검색해 보세요."
          >
            <Link href="/search" className="btn btn-secondary btn-sm">
              새로 검색
            </Link>
          </EmptyState>
        </div>
      ) : (
        <div className="space-y-5">
          <p className="text-sm text-slate-500">
            <b className="font-bold text-slate-800">‘{rawQ}’</b> 검색 결과 총 <b className="font-bold text-slate-800">{total}</b>건
            <span className="ml-1 text-xs text-slate-400">(항목별 최대 30건)</span>
          </p>

          {/* ---------- TNR 건 ---------- */}
          {cases.length > 0 && (
            <section className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
                <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
                  <Icon name="paw" className="h-[18px] w-[18px] text-emerald-600" />
                  TNR 건
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">{cases.length}</span>
                </h2>
                <Link href="/tnr" className="text-xs font-semibold text-emerald-700 hover:underline">
                  TNR 목록 →
                </Link>
              </div>
              <ul>
                {cases.map((c) => {
                  const assignee = c.assignee_id ? profileMap.get(c.assignee_id) : undefined
                  return (
                    <li key={c.id} className="border-b border-slate-100 last:border-0">
                      <Link href={`/tnr/${c.id}`} className="block px-4 py-3 transition hover:bg-slate-50 sm:px-5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="min-w-0 truncate text-sm font-bold text-slate-900">
                            <span className="mr-1.5 font-mono text-xs text-slate-400">{c.case_no}</span>
                            {c.site_name}
                          </p>
                          <CaseStatusBadge status={c.status} />
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {c.address ? `${c.address} · ` : ''}
                          {c.reporter_name || '신고자 없음'}
                          {c.reporter_phone ? ` ${maskPhone(c.reporter_phone)}` : ''}
                          {assignee ? ` · 담당 ${assignee.name}` : ''} · 등록 {fmtDateTime(c.created_at)}
                        </p>
                        {c.cat_desc && <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{c.cat_desc}</p>}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {/* ---------- 연락 일지 ---------- */}
          {logs.length > 0 && (
            <section className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
                <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
                  <Icon name="phone" className="h-[18px] w-[18px] text-emerald-600" />
                  연락 일지
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">{logs.length}</span>
                </h2>
                <Link href="/logs?tab=all" className="text-xs font-semibold text-emerald-700 hover:underline">
                  일지 목록 →
                </Link>
              </div>
              <ul>
                {logs.map((log) => {
                  const assignee = log.assignee_id ? profileMap.get(log.assignee_id) : undefined
                  const c = log.case_id ? caseMap.get(log.case_id) : undefined
                  return (
                    <li key={log.id} className="border-b border-slate-100 last:border-0">
                      <Link href={`/logs/${log.id}`} className="block px-4 py-3 transition hover:bg-slate-50 sm:px-5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="min-w-0 truncate text-xs font-semibold text-slate-500">
                            {fmtDateTime(log.occurred_at)} · {log.channel} {log.direction} · {log.category}
                          </p>
                          <LogStatusBadge status={log.status} />
                        </div>
                        <p className="mt-1 text-sm font-bold text-slate-900">
                          {log.contact_name || '이름 없음'}
                          {log.contact_phone && (
                            <span className="ml-1.5 text-xs font-medium text-slate-500">{maskPhone(log.contact_phone)}</span>
                          )}
                        </p>
                        <p className="mt-0.5 line-clamp-2 text-[13px] leading-relaxed text-slate-600">{log.content}</p>
                        {(assignee || c) && (
                          <p className="mt-1 text-[11px] text-slate-400">
                            {c ? `${c.case_no} · ${c.site_name}` : ''}
                            {c && assignee ? ' · ' : ''}
                            {assignee ? assignee.name : ''}
                          </p>
                        )}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {/* ---------- 포획틀 ---------- */}
          {traps.length > 0 && (
            <section className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3.5 sm:px-5">
                <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
                  <Icon name="inbox" className="h-[18px] w-[18px] text-emerald-600" />
                  포획틀
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">{traps.length}</span>
                </h2>
                <Link href="/traps" className="text-xs font-semibold text-emerald-700 hover:underline">
                  포획틀 목록 →
                </Link>
              </div>
              <ul>
                {traps.map((t) => {
                  const c = t.current_case_id ? caseMap.get(t.current_case_id) : undefined
                  return (
                    <li key={t.id} className="border-b border-slate-100 last:border-0">
                      <Link href={`/traps/${t.id}`} className="block px-4 py-3 transition hover:bg-slate-50 sm:px-5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="min-w-0 truncate text-sm font-bold text-slate-900">
                            <span className="font-mono">{t.code}</span>
                            {t.alias && <span className="ml-1.5 font-normal text-slate-500">{t.alias}</span>}
                          </p>
                          <TrapStatusBadge status={t.status} dot />
                        </div>
                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                          <span>{t.current_location || '위치 미입력'}</span>
                          {c && (
                            <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                              <Avatar name={c.site_name} className="h-4 w-4 text-[9px]" />
                              {c.case_no} · {c.site_name}
                            </span>
                          )}
                          {t.memo && <span className="line-clamp-1 text-slate-400">· {t.memo}</span>}
                        </p>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
