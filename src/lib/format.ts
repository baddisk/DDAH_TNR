/**
 * 날짜·시간 유틸리티 — 모든 표시와 입력은 한국 표준시(KST, UTC+9) 기준입니다.
 * KST 는 서머타임이 없으므로 고정 오프셋(+9시간)으로 계산합니다.
 */

export const KST_OFFSET_MS = 9 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'] as const

export function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function toMs(d: string | number | Date): number {
  if (typeof d === 'number') return d
  if (d instanceof Date) return d.getTime()
  return new Date(d).getTime()
}

/** KST 벽시계 기준으로 이동한 Date (getUTC* 를 쓰면 KST 값이 나옴) */
function shifted(d: string | number | Date): Date {
  return new Date(toMs(d) + KST_OFFSET_MS)
}

// ---------- Date 키 (YYYY-MM-DD, KST) ----------

export function kstDateKey(d: string | number | Date = new Date()): string {
  const s = shifted(d)
  return `${s.getUTCFullYear()}-${pad2(s.getUTCMonth() + 1)}-${pad2(s.getUTCDate())}`
}

export function kstTimeKey(d: string | number | Date = new Date()): string {
  const s = shifted(d)
  return `${pad2(s.getUTCHours())}:${pad2(s.getUTCMinutes())}`
}

/** <input type="datetime-local"> 값 (YYYY-MM-DDTHH:mm, KST) */
export function kstInputValue(d: string | number | Date = new Date()): string {
  return `${kstDateKey(d)}T${kstTimeKey(d)}`
}

/** datetime-local(KST) -> ISO(UTC) */
export function fromKstInput(value: string | null | undefined): string | null {
  if (!value) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value)
  if (!m) return null
  const dt = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:00+09:00`)
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString()
}

/** date input(YYYY-MM-DD) + KST 시각(HH:mm) -> ISO(UTC) */
export function dateInputToIso(date: string | null | undefined, time = '10:00'): string | null {
  if (!date) return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
  const dt = new Date(`${date}T${time}:00+09:00`)
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString()
}

/** ISO -> date input 값 (YYYY-MM-DD, KST) */
export function isoToDateInput(iso: string | null | undefined): string {
  return iso ? kstDateKey(iso) : ''
}

export function dateKeyParts(key: string): { y: number; m: number; d: number } {
  const [y, m, d] = key.split('-').map(Number)
  return { y: y || 1970, m: m || 1, d: d || 1 }
}

export function isValidDateKey(key: string | null | undefined): key is string {
  return !!key && /^\d{4}-\d{2}-\d{2}$/.test(key)
}

/** KST 하루의 [시작, 다음날 시작) ISO 범위 */
export function kstDayRange(dateKey: string): { start: string; end: string } {
  const start = new Date(`${dateKey}T00:00:00+09:00`)
  const end = new Date(start.getTime() + DAY_MS)
  return { start: start.toISOString(), end: end.toISOString() }
}

/** date key 에 일수를 더함 */
export function addDaysKey(dateKey: string, n: number): string {
  const { y, m, d } = dateKeyParts(dateKey)
  const t = new Date(Date.UTC(y, m - 1, d) + n * DAY_MS)
  return `${t.getUTCFullYear()}-${pad2(t.getUTCMonth() + 1)}-${pad2(t.getUTCDate())}`
}

/** date key 의 요일 (0=일) */
export function weekdayIndexFromKey(dateKey: string): number {
  const { y, m, d } = dateKeyParts(dateKey)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

export function weekdayKoFromKey(dateKey: string): string {
  return WEEKDAYS[weekdayIndexFromKey(dateKey)]
}

export function todayKeyKst(): string {
  return kstDateKey(new Date())
}

// ---------- 월(月) 키 ----------

export function currentMonthKey(): string {
  return kstDateKey().slice(0, 7)
}

export function isValidMonthKey(key: string | null | undefined): key is string {
  return !!key && /^\d{4}-(0[1-9]|1[0-2])$/.test(key)
}

export function addMonthsKey(monthKey: string, n: number): string {
  const [y, m] = monthKey.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1 + n, 1))
  return `${t.getUTCFullYear()}-${pad2(t.getUTCMonth() + 1)}`
}

export function monthRange(monthKey: string): {
  start: string
  end: string
  prev: string
  next: string
  label: string
  firstKey: string
  lastKey: string
  days: number
} {
  const [y, m] = monthKey.split('-').map(Number)
  const firstKey = `${monthKey}-01`
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const lastKey = `${monthKey}-${pad2(days)}`
  const start = new Date(`${firstKey}T00:00:00+09:00`).toISOString()
  const end = new Date(new Date(`${firstKey}T00:00:00+09:00`).getTime() + days * DAY_MS).toISOString()
  return {
    start,
    end,
    prev: addMonthsKey(monthKey, -1),
    next: addMonthsKey(monthKey, 1),
    label: `${y}년 ${m}월`,
    firstKey,
    lastKey,
    days,
  }
}

/** 월간 달력 그리드(일요일 시작, 6주=42칸)의 시작 date key */
export function monthGridStart(monthKey: string): string {
  const firstKey = `${monthKey}-01`
  const w = weekdayIndexFromKey(firstKey)
  return addDaysKey(firstKey, -w)
}

// ---------- 표시 포맷 ----------

export function fmtDate(d: string | number | Date | null | undefined): string {
  if (!d) return ''
  const s = shifted(d)
  return `${s.getUTCMonth() + 1}/${s.getUTCDate()}`
}

export function fmtDateFull(d: string | number | Date | null | undefined): string {
  if (!d) return ''
  const s = shifted(d)
  return `${s.getUTCMonth() + 1}월 ${s.getUTCDate()}일 (${WEEKDAYS[s.getUTCDay()]})`
}

export function fmtDateFullKey(dateKey: string): string {
  const { m, d } = dateKeyParts(dateKey)
  return `${m}월 ${d}일 (${weekdayKoFromKey(dateKey)})`
}

export function fmtDateKeyWithYear(dateKey: string): string {
  const { y, m, d } = dateKeyParts(dateKey)
  return `${y}년 ${m}월 ${d}일 (${weekdayKoFromKey(dateKey)})`
}

export function fmtTime(d: string | number | Date | null | undefined): string {
  if (!d) return ''
  return kstTimeKey(d)
}

export function fmtDateTime(d: string | number | Date | null | undefined): string {
  if (!d) return ''
  const s = shifted(d)
  return `${s.getUTCMonth() + 1}/${s.getUTCDate()} (${WEEKDAYS[s.getUTCDay()]}) ${pad2(s.getUTCHours())}:${pad2(s.getUTCMinutes())}`
}

export function fmtDateTimeFull(d: string | number | Date | null | undefined): string {
  if (!d) return ''
  const s = shifted(d)
  return `${s.getUTCFullYear()}년 ${s.getUTCMonth() + 1}월 ${s.getUTCDate()}일 (${WEEKDAYS[s.getUTCDay()]}) ${pad2(s.getUTCHours())}:${pad2(s.getUTCMinutes())}`
}

/** 엑셀/CSV 용 'YYYY-MM-DD HH:mm' (KST) */
export function fmtDateTimeCsv(d: string | number | Date | null | undefined): string {
  if (!d) return ''
  const s = shifted(d)
  return `${s.getUTCFullYear()}-${pad2(s.getUTCMonth() + 1)}-${pad2(s.getUTCDate())} ${pad2(s.getUTCHours())}:${pad2(s.getUTCMinutes())}`
}

/** 일정 카드용: 오늘이면 '오늘 HH:mm', 내일이면 '내일 HH:mm', 아니면 '12/25 (금) 10:00' */
export function fmtEventTime(iso: string, now: string | number | Date = new Date()): string {
  const nowKey = kstDateKey(now)
  const key = kstDateKey(iso)
  const hm = kstTimeKey(iso)
  if (key === nowKey) return `오늘 ${hm}`
  if (key === addDaysKey(nowKey, 1)) return `내일 ${hm}`
  if (key === addDaysKey(nowKey, -1)) return `어제 ${hm}`
  return fmtDateTime(iso)
}

/** from 부터 to(기본: 지금)까지 경과 시간 텍스트 */
export function elapsedText(from: string | number | Date, to: string | number | Date = new Date()): string {
  const diff = Math.max(0, toMs(to) - toMs(from))
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return '방금'
  if (mins < 60) return `${mins}분`
  const hours = Math.floor(mins / 60)
  const remM = mins % 60
  if (hours < 24) return remM ? `${hours}시간 ${remM}분` : `${hours}시간`
  const days = Math.floor(hours / 24)
  const remH = hours % 24
  return remH ? `${days}일 ${remH}시간` : `${days}일`
}

/** 지난 시간/남은 시간 텍스트: '3시간 지남', '2일 후' */
export function relativeText(target: string | number | Date, now: string | number | Date = new Date()): string {
  const diff = toMs(target) - toMs(now)
  const abs = Math.abs(diff)
  if (abs < 60000) return '방금'
  const mins = Math.floor(abs / 60000)
  let text: string
  if (mins < 60) {
    text = `${mins}분`
  } else {
    const hours = Math.floor(mins / 60)
    const remM = mins % 60
    if (hours < 24) {
      text = remM ? `${hours}시간 ${remM}분` : `${hours}시간`
    } else {
      const days = Math.floor(hours / 24)
      const remH = hours % 24
      text = remH ? `${days}일 ${remH}시간` : `${days}일`
    }
  }
  return diff < 0 ? `${text} 지남` : `${text} 후`
}

export function greetingKst(now: string | number | Date = new Date()): string {
  const h = shifted(now).getUTCHours()
  if (h < 12) return '좋은 아침이에요'
  if (h < 18) return '좋은 오후예요'
  return '오늘도 수고 많으세요'
}

/** 평균 일수 계산 (종료 - 시작) */
export function avgDays(pairs: Array<{ from: string; to: string }>): number | null {
  const valid = pairs.filter((p) => p.from && p.to)
  if (!valid.length) return null
  const total = valid.reduce((acc, p) => acc + (toMs(p.to) - toMs(p.from)) / DAY_MS, 0)
  return Math.round((total / valid.length) * 10) / 10
}

// ---------- 전화번호 ----------

export function digitsOnly(value: string | null | undefined): string {
  return (value ?? '').replace(/\D/g, '')
}

export function formatPhone(phone: string | null | undefined): string {
  const d = digitsOnly(phone)
  if (!d) return phone ?? ''
  if (d.length === 11) return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`
  if (d.length === 10) return d.startsWith('02') ? `${d.slice(0, 2)}-${d.slice(2, 6)}-${d.slice(6)}` : `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`
  if (d.length === 9 && d.startsWith('02')) return `${d.slice(0, 2)}-${d.slice(2, 5)}-${d.slice(5)}`
  if (d.length === 9) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`
  return phone ?? ''
}

/** 목록 화면용 가운데 자리 가림: 010-****-5678 */
export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return ''
  const d = digitsOnly(phone)
  if (d.length >= 9) return `${d.slice(0, 3)}-****-${d.slice(-4)}`
  if (d.length >= 5) return `${d.slice(0, 2)}****${d.slice(-2)}`
  return phone
}

/** 전화번호에서 검색용 숫자열 */
export function phoneSearchDigits(value: string | null | undefined): string | null {
  const d = digitsOnly(value)
  return d.length >= 3 ? d : null
}

/** 입력 문자열이 PostgREST or/ilike 필터에서 안전하도록 특수문자 제거 */
export function sanitizeSearch(q: string): string {
  return q.replace(/[%,()\\*"']/g, ' ').replace(/\s+/g, ' ').trim()
}
