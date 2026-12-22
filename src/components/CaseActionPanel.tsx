'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { Sheet, FormMessage } from './Sheet'
import { Icon } from './Icons'
import { Field } from './ui'
import { advanceCaseAction, recoverTrapAction } from '@/lib/actions/tnr'
import { fromKstInput, kstInputValue } from '@/lib/format'
import type { CaseActionName, Hospital, TnrCase, Trap } from '@/lib/types'

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

function nowInput(): string {
  return kstInputValue(new Date())
}

function plusHoursInput(baseMs: number, hours: number): string {
  return kstInputValue(baseMs + hours * HOUR_MS)
}

function plusDaysFromInput(value: string, days: number): string {
  const iso = fromKstInput(value)
  if (!iso) return value
  return kstInputValue(new Date(iso).getTime() + days * DAY_MS)
}

type SheetKind = null | 'check' | 'caught' | 'deliver' | 'surgery' | 'release' | 'close' | 'recover'

type TrapLite = Pick<Trap, 'id' | 'code' | 'alias' | 'status' | 'current_case_id' | 'current_location'>

export function CaseActionPanel({
  caseRow,
  traps,
  hospitals,
  firstCheckHours,
  withdrawDays,
  releaseAfterSurgeryDays,
  trap,
}: {
  caseRow: TnrCase
  traps: TrapLite[]
  hospitals: Hospital[]
  firstCheckHours: number
  withdrawDays: number
  releaseAfterSurgeryDays: number
  trap: TrapLite | null
}) {
  const router = useRouter()
  const [sheet, setSheet] = useState<SheetKind>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const status = caseRow.status
  const isOpen = !caseRow.closed_at && ['설치 예정', '포획 대기', '이송 대기', '병원', '방사 대기'].includes(status)
  const canWithdraw = status === '설치 예정' || status === '포획 대기'
  const canRecover = !!trap && ['병원 보관', '설치됨', '회수·운반 중'].includes(trap.status)

  function closeSheet() {
    setSheet(null)
    setError(null)
  }

  async function runAction(action: CaseActionName, payload: Record<string, unknown>): Promise<string | null> {
    setError(null)
    const res = await advanceCaseAction(caseRow.id, action, payload)
    if (!res.ok) return res.error
    setSheet(null)
    router.refresh()
    return null
  }

  async function runRecover(memo: string): Promise<string | null> {
    if (!trap) return '연결된 포획틀이 없습니다.'
    setError(null)
    const res = await recoverTrapAction(trap.id, memo)
    if (!res.ok) return res.error
    setSheet(null)
    router.refresh()
    return null
  }

  return (
    <>
      <section className="card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <Icon name="paw" className="h-[18px] w-[18px]" />
          </span>
          <h2 className="text-[15px] font-bold text-slate-900">다음 할 일</h2>
        </div>
        <div className="space-y-3 p-4 sm:p-5">
          {/* ================= 설치 예정 ================= */}
          {status === '설치 예정' && (
            <InstallForm
              caseRow={caseRow}
              traps={traps}
              firstCheckHours={firstCheckHours}
              withdrawDays={withdrawDays}
              onSubmit={(payload) => runAction('install', payload)}
            />
          )}

          {/* ================= 포획 대기 ================= */}
          {status === '포획 대기' && (
            <>
              <p className="text-sm leading-relaxed text-slate-600">
                현장에 설치한 포획틀을 확인하세요. 고양이가 잡혔으면 <b className="text-slate-800">포획 확인·수거</b>,
                아직이면 <b className="text-slate-800">점검만 완료</b>로 다음 점검 일정을 잡습니다.
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                <button type="button" onClick={() => setSheet('caught')} className="btn btn-primary w-full">
                  <Icon name="check" className="h-4 w-4" />
                  포획 확인·수거
                </button>
                <button type="button" onClick={() => setSheet('check')} className="btn btn-secondary w-full">
                  <Icon name="clock" className="h-4 w-4" />
                  점검만 완료 (포획 없음)
                </button>
              </div>
              {(canRecover || canWithdraw) && (
                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  {canRecover && (
                    <button type="button" onClick={() => setSheet('recover')} className="btn btn-secondary btn-sm">
                      <Icon name="inbox" className="h-4 w-4" />
                      포획틀 회수
                    </button>
                  )}
                  {canWithdraw && (
                    <button type="button" onClick={() => setSheet('close')} className="btn btn-secondary btn-sm">
                      <Icon name="x" className="h-4 w-4" />
                      미포획 철수·종결
                    </button>
                  )}
                </div>
              )}
            </>
          )}

          {/* ================= 이송 대기 ================= */}
          {status === '이송 대기' && (
            <>
              <p className="text-sm leading-relaxed text-slate-600">
                고양이를 포획했습니다. 병원으로 이송한 뒤 <b className="text-slate-800">병원 이송 완료</b>를 기록하세요.
                이송 예정 일정은 캘린더에서 확인할 수 있습니다.
              </p>
              <button type="button" onClick={() => setSheet('deliver')} className="btn btn-primary w-full">
                <Icon name="hospital" className="h-4 w-4" />
                병원 이송 완료 기록
              </button>
              {canRecover && (
                <button type="button" onClick={() => setSheet('recover')} className="btn btn-secondary btn-sm">
                  <Icon name="inbox" className="h-4 w-4" />
                  포획틀 회수
                </button>
              )}
            </>
          )}

          {/* ================= 병원 ================= */}
          {status === '병원' && (
            <>
              <p className="text-sm leading-relaxed text-slate-600">
                병원에 인계한 고양이의 수술 결과를 기록하세요. 수술 완료를 기록하면 방사 예정 일정이 자동으로 잡힙니다.
              </p>
              <button type="button" onClick={() => setSheet('surgery')} className="btn btn-primary w-full">
                <Icon name="hospital" className="h-4 w-4" />
                수술 완료 기록
              </button>
              {canRecover && (
                <button type="button" onClick={() => setSheet('recover')} className="btn btn-secondary btn-sm">
                  <Icon name="inbox" className="h-4 w-4" />
                  포획틀 회수
                </button>
              )}
            </>
          )}

          {/* ================= 방사 대기 ================= */}
          {status === '방사 대기' && (
            <>
              <p className="text-sm leading-relaxed text-slate-600">
                수술을 마친 고양이를 원래 자리로 방사하세요. 방사 완료를 기록하면 TNR 건이 종결됩니다.
              </p>
              <button type="button" onClick={() => setSheet('release')} className="btn btn-primary w-full">
                <Icon name="check" className="h-4 w-4" />
                방사 완료 (종결)
              </button>
              {canRecover && (
                <button type="button" onClick={() => setSheet('recover')} className="btn btn-secondary btn-sm">
                  <Icon name="inbox" className="h-4 w-4" />
                  포획틀 회수
                </button>
              )}
            </>
          )}

          {!isOpen && (
            <p className="text-sm leading-relaxed text-slate-600">
              {status === '방사 완료'
                ? '모든 과정이 끝나고 종결된 TNR 건입니다.'
                : status === '미포획 종결'
                  ? '포획 없이 철수해 종결된 TNR 건입니다.'
                  : '취소 처리된 TNR 건입니다.'}
              {trap && ['병원 보관', '설치됨', '회수·운반 중'].includes(trap.status) && (
                <span className="mt-2 block">
                  아직 회수하지 않은 포획틀({trap.code})이 있습니다.{' '}
                  <button
                    type="button"
                    onClick={() => setSheet('recover')}
                    className="font-bold text-emerald-700 underline underline-offset-2"
                  >
                    포획틀 회수 처리
                  </button>
                </span>
              )}
            </p>
          )}

          {isOpen && status !== '포획 대기' && status !== '설치 예정' && (
            <div className="border-t border-slate-100 pt-3">
              <button type="button" onClick={() => setSheet('close')} className="btn btn-ghost btn-sm text-slate-500">
                <Icon name="x" className="h-4 w-4" />
                이 건을 취소·종결하기
              </button>
            </div>
          )}
        </div>
      </section>

      {/* ================= 시트들 ================= */}
      {sheet === 'caught' && (
        <CaughtSheet
          caseRow={caseRow}
          onClose={closeSheet}
          onSubmit={(payload) => runAction('caught', payload)}
        />
      )}
      {sheet === 'check' && (
        <CheckSheet
          firstCheckHours={firstCheckHours}
          onClose={closeSheet}
          onSubmit={(payload) => runAction('check_only', payload)}
        />
      )}
      {sheet === 'deliver' && (
        <DeliverSheet
          caseRow={caseRow}
          hospitals={hospitals}
          onClose={closeSheet}
          onSubmit={(payload) => runAction('deliver', payload)}
        />
      )}
      {sheet === 'surgery' && (
        <SurgerySheet
          caseRow={caseRow}
          releaseAfterSurgeryDays={releaseAfterSurgeryDays}
          onClose={closeSheet}
          onSubmit={(payload) => runAction('surgery', payload)}
        />
      )}
      {sheet === 'release' && (
        <ReleaseSheet
          caseRow={caseRow}
          trap={trap}
          onClose={closeSheet}
          onSubmit={(payload) => runAction('release', payload)}
        />
      )}
      {sheet === 'close' && (
        <CloseSheet
          caseRow={caseRow}
          trap={trap}
          onClose={closeSheet}
          onSubmit={async (payload, isWithdraw) => runAction(isWithdraw ? 'withdraw' : 'close', payload)}
        />
      )}
      {sheet === 'recover' && trap && (
        <RecoverSheet trap={trap} onClose={closeSheet} onSubmit={runRecover} />
      )}
      {error && !sheet && <FormMessage error={error} />}
    </>
  )
}

/* ============================================================
   공통 시트 레이아웃
   ============================================================ */

function ActionSheet({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <Sheet open onClose={onClose} title={title}>
      {children}
    </Sheet>
  )
}

function SheetError({ error }: { error: string | null }) {
  if (!error) return null
  return (
    <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700">
      {error}
    </p>
  )
}

/* ============================================================
   1) 설치 (inline)
   ============================================================ */

function InstallForm({
  caseRow,
  traps,
  firstCheckHours,
  withdrawDays,
  onSubmit,
}: {
  caseRow: TnrCase
  traps: TrapLite[]
  firstCheckHours: number
  withdrawDays: number
  onSubmit: (payload: Record<string, unknown>) => Promise<string | null>
}) {
  const available = traps.filter((t) => t.status === '사용 가능' && !t.current_case_id)
  const [trapId, setTrapId] = useState('')
  const [installedAt, setInstalledAt] = useState(() => nowInput())
  const [nextCheckAt, setNextCheckAt] = useState(() => plusHoursInput(Date.now(), firstCheckHours))
  const [touchedNext, setTouchedNext] = useState(false)
  const [location, setLocation] = useState(caseRow.address || caseRow.site_name)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!trapId) {
      setError('설치할 포획틀을 선택하세요.')
      return
    }
    const installedIso = fromKstInput(installedAt)
    if (!installedIso) {
      setError('설치 일시를 입력하세요.')
      return
    }
    const nextIso = fromKstInput(nextCheckAt)
    if (!nextIso) {
      setError('첫 점검 일시를 입력하세요.')
      return
    }
    if (nextIso <= installedIso) {
      setError('첫 점검 일시는 설치 일시보다 늦어야 합니다.')
      return
    }
    setBusy(true)
    const payload: Record<string, unknown> = {
      trap_id: trapId,
      installed_at: installedIso,
      next_check_at: nextIso,
      location: location.trim(),
    }
    const err = await onSubmit(payload)
    if (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <p className="text-sm leading-relaxed text-slate-600">
        현장에 포획틀을 설치했습니다. 사용 가능한 포획틀을 선택하면 <b className="text-slate-800">중복 배정 없이</b>{' '}
        자동으로 배정되고, 첫 점검·미포획 철수 기한 일정이 만들어집니다.
      </p>

      {available.length === 0 ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm leading-relaxed text-amber-900">
          지금 사용 가능한 포획틀이 없습니다. <Link href="/traps" className="font-bold underline">포획틀 메뉴</Link>에서
          세척 완료·회수 상태를 먼저 정리해 주세요.
        </div>
      ) : (
        <Field label="설치할 포획틀" required hint={`사용 가능 ${available.length}대 · 이미 다른 건에 배정된 포획틀은 목록에 나오지 않습니다.`}>
          <select className="input" value={trapId} onChange={(e) => setTrapId(e.target.value)}>
            <option value="">포획틀 선택</option>
            {available.map((t) => (
              <option key={t.id} value={t.id}>
                {t.code}
                {t.alias ? ` · ${t.alias}` : ''}
              </option>
            ))}
          </select>
        </Field>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label="설치 일시" required>
          <input
            className="input"
            type="datetime-local"
            value={installedAt}
            onChange={(e) => {
              setInstalledAt(e.target.value)
              // 사용자가 첫 점검을 직접 바꾸지 않았다면 설치 시각 기준으로 자동 조정
              if (!touchedNext) {
                const iso = fromKstInput(e.target.value)
                if (iso) setNextCheckAt(kstInputValue(new Date(iso).getTime() + firstCheckHours * HOUR_MS))
              }
            }}
          />
        </Field>
        <Field label="첫 점검 일시" hint={`기본: 설치 후 ${firstCheckHours}시간 · 미포획 철수 기한은 설치 후 ${withdrawDays}일`}>
          <input
            className="input"
            type="datetime-local"
            value={nextCheckAt}
            onChange={(e) => {
              setTouchedNext(true)
              setNextCheckAt(e.target.value)
            }}
          />
        </Field>
      </div>

      <Field label="설치 장소">
        <input
          className="input"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="예: ○○리 마을회관 뒤편"
        />
      </Field>

      <SheetError error={error} />

      <button type="submit" disabled={busy || available.length === 0} className="btn btn-primary w-full">
        <Icon name="check" className="h-4 w-4" />
        {busy ? '처리 중…' : '포획틀 설치 완료'}
      </button>
    </form>
  )
}

/* ============================================================
   2) 점검만 완료
   ============================================================ */

function CheckSheet({
  firstCheckHours,
  onClose,
  onSubmit,
}: {
  firstCheckHours: number
  onClose: () => void
  onSubmit: (payload: Record<string, unknown>) => Promise<string | null>
}) {
  const [checkedAt, setCheckedAt] = useState(() => nowInput())
  const [nextCheckAt, setNextCheckAt] = useState(() => plusHoursInput(Date.now(), firstCheckHours))
  const [memo, setMemo] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const checkedIso = fromKstInput(checkedAt)
    const nextIso = fromKstInput(nextCheckAt)
    if (!checkedIso) return setError('점검 일시를 입력하세요.')
    if (!nextIso) return setError('다음 점검 일시를 입력하세요.')
    if (nextIso <= checkedIso) return setError('다음 점검 일시는 지금 점검 일시보다 늦어야 합니다.')
    setBusy(true)
    const err = await onSubmit({ checked_at: checkedIso, next_check_at: nextIso, memo: memo.trim() })
    if (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <ActionSheet title="점검만 완료 (포획 없음)" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm leading-relaxed text-slate-600">
          이번 점검에서는 포획이 없었습니다. 다음 점검 일정을 정하면 기존 점검 일정은 완료 처리되고 새 일정이 자동으로
          만들어집니다.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="점검 일시" required>
            <input className="input" type="datetime-local" value={checkedAt} onChange={(e) => setCheckedAt(e.target.value)} />
          </Field>
          <Field label="다음 점검 일시" required hint={`기본 ${firstCheckHours}시간 후`}>
            <input className="input" type="datetime-local" value={nextCheckAt} onChange={(e) => setNextCheckAt(e.target.value)} />
          </Field>
        </div>
        <Field label="점검 메모 (선택)">
          <input className="input" value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="예: 먹이만 줄어듦, 인기척 없음" />
        </Field>
        <SheetError error={error} />
        <div className="flex gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-secondary flex-1">취소</button>
          <button type="submit" disabled={busy} className="btn btn-primary flex-[2]">{busy ? '처리 중…' : '점검 완료 기록'}</button>
        </div>
      </form>
    </ActionSheet>
  )
}

/* ============================================================
   3) 포획 확인·수거
   ============================================================ */

function CaughtSheet({
  caseRow,
  onClose,
  onSubmit,
}: {
  caseRow: TnrCase
  onClose: () => void
  onSubmit: (payload: Record<string, unknown>) => Promise<string | null>
}) {
  const [caughtAt, setCaughtAt] = useState(() => nowInput())
  const [deliverAt, setDeliverAt] = useState(() => plusHoursInput(Date.now(), 3))
  const [catDesc, setCatDesc] = useState(caseRow.cat_desc ?? '')
  const [location, setLocation] = useState('회수·운반 중')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const caughtIso = fromKstInput(caughtAt)
    if (!caughtIso) return setError('포획 일시를 입력하세요.')
    const deliverIso = deliverAt ? fromKstInput(deliverAt) : null
    if (deliverAt && !deliverIso) return setError('병원 이송 예정 일시를 다시 확인하세요.')
    if (deliverIso && deliverIso < caughtIso) return setError('병원 이송 예정 일시는 포획 일시보다 늦어야 합니다.')
    setBusy(true)
    const payload: Record<string, unknown> = {
      caught_at: caughtIso,
      deliver_at: deliverIso,
      cat_desc: catDesc.trim(),
      location: location.trim(),
    }
    const err = await onSubmit(payload)
    if (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <ActionSheet title="포획 확인·수거" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm leading-relaxed text-slate-600">
          고양이가 포획되었습니다. 포획틀은 <b className="text-slate-800">‘회수·운반 중’</b> 상태가 되고, 병원 이송 예정
          일정이 자동으로 만들어집니다.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="포획 일시" required>
            <input
              className="input"
              type="datetime-local"
              value={caughtAt}
              onChange={(e) => {
                setCaughtAt(e.target.value)
                const iso = fromKstInput(e.target.value)
                if (iso) setDeliverAt(kstInputValue(new Date(iso).getTime() + 3 * HOUR_MS))
              }}
            />
          </Field>
          <Field label="병원 이송 예정 일시" hint="기본: 포획 후 3시간">
            <input className="input" type="datetime-local" value={deliverAt} onChange={(e) => setDeliverAt(e.target.value)} />
          </Field>
        </div>
        <Field label="고양이 특징">
          <textarea
            className="input"
            rows={2}
            value={catDesc}
            onChange={(e) => setCatDesc(e.target.value)}
            placeholder="예: 검은색 줄무늬, 성묘, 수컷으로 보임"
          />
        </Field>
        <Field label="포획틀 위치">
          <input className="input" value={location} onChange={(e) => setLocation(e.target.value)} />
        </Field>
        <SheetError error={error} />
        <div className="flex gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-secondary flex-1">취소</button>
          <button type="submit" disabled={busy} className="btn btn-primary flex-[2]">{busy ? '처리 중…' : '포획 확인 저장'}</button>
        </div>
      </form>
    </ActionSheet>
  )
}

/* ============================================================
   4) 병원 이송 완료
   ============================================================ */

function DeliverSheet({
  caseRow,
  hospitals,
  onClose,
  onSubmit,
}: {
  caseRow: TnrCase
  hospitals: Hospital[]
  onClose: () => void
  onSubmit: (payload: Record<string, unknown>) => Promise<string | null>
}) {
  const [hospitalId, setHospitalId] = useState(() => caseRow.hospital_id ?? (hospitals.length === 1 ? hospitals[0].id : ''))
  const [keepOverride, setKeepOverride] = useState<boolean | null>(null)
  const [deliveredAt, setDeliveredAt] = useState(() => nowInput())
  const [surgeryPlannedAt, setSurgeryPlannedAt] = useState('')
  const [pickupAt, setPickupAt] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const selected = hospitals.find((h) => h.id === hospitalId) ?? null
  const keep = keepOverride ?? selected?.default_keep_trap ?? false

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!hospitalId) return setError('이송한 병원을 선택하세요.')
    const deliveredIso = fromKstInput(deliveredAt)
    if (!deliveredIso) return setError('이송 일시를 입력하세요.')
    const surgeryIso = surgeryPlannedAt ? fromKstInput(surgeryPlannedAt) : null
    const pickupIso = pickupAt ? fromKstInput(pickupAt) : null
    if (surgeryPlannedAt && !surgeryIso) return setError('수술 예정 일시를 다시 확인하세요.')
    if (pickupAt && !pickupIso) return setError('병원 인수 예정 일시를 다시 확인하세요.')
    setBusy(true)
    const err = await onSubmit({
      hospital_id: hospitalId,
      delivered_at: deliveredIso,
      surgery_planned_at: surgeryIso,
      hospital_pickup_at: pickupIso,
      keep_trap_at_hospital: keep,
    })
    if (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <ActionSheet title="병원 이송 완료" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {hospitals.length === 0 && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
            등록된 병원이 없습니다. 관리자가 <Link href="/settings" className="font-bold underline">설정</Link>에서 병원을 먼저
            등록해야 합니다.
          </div>
        )}
        <Field label="이송한 병원" required>
          <select className="input" value={hospitalId} onChange={(e) => { setHospitalId(e.target.value); setKeepOverride(null) }}>
            <option value="">병원 선택</option>
            {hospitals.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
                {h.phone ? ` (${h.phone})` : ''}
              </option>
            ))}
          </select>
        </Field>

        <Field label="이송 일시" required>
          <input className="input" type="datetime-local" value={deliveredAt} onChange={(e) => setDeliveredAt(e.target.value)} />
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="수술 예정 일시 (선택)" hint="비워 두면 ‘병원 일정 확인’ 일정이 다음 날 오전 10시에 생깁니다.">
            <input
              className="input"
              type="datetime-local"
              value={surgeryPlannedAt}
              onChange={(e) => setSurgeryPlannedAt(e.target.value)}
            />
          </Field>
          <Field label="병원 인수 예정 일시 (선택)" hint="병원에서 고양이를 인수하기로 한 경우">
            <input className="input" type="datetime-local" value={pickupAt} onChange={(e) => setPickupAt(e.target.value)} />
          </Field>
        </div>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3">
          <input
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            checked={keep}
            onChange={(e) => setKeepOverride(e.target.checked)}
          />
          <span className="text-sm">
            <span className="block font-bold text-slate-800">포획틀을 병원에 보관합니다</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">
              {keep
                ? '포획틀 상태가 ‘병원 보관’이 됩니다. 방사 후 회수 일정이 자동으로 생깁니다.'
                : '체크를 끄면 포획틀을 센터로 가져온 것으로 보고 ‘세척 중’ 상태와 세척·소독 일정이 만들어집니다.'}
              {selected && (
                <span className="mt-0.5 block text-slate-400">
                  {selected.name} 기본값: {selected.default_keep_trap ? '병원 보관' : '센터 회수'} (설정에서 변경 가능)
                </span>
              )}
            </span>
          </span>
        </label>

        <SheetError error={error} />
        <div className="flex gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-secondary flex-1">취소</button>
          <button type="submit" disabled={busy || hospitals.length === 0} className="btn btn-primary flex-[2]">
            {busy ? '처리 중…' : '병원 이송 완료'}
          </button>
        </div>
      </form>
    </ActionSheet>
  )
}

/* ============================================================
   5) 수술 완료
   ============================================================ */

function SurgerySheet({
  caseRow,
  releaseAfterSurgeryDays,
  onClose,
  onSubmit,
}: {
  caseRow: TnrCase
  releaseAfterSurgeryDays: number
  onClose: () => void
  onSubmit: (payload: Record<string, unknown>) => Promise<string | null>
}) {
  const [surgeryAt, setSurgeryAt] = useState(() => nowInput())
  const [catSex, setCatSex] = useState<'수컷' | '암컷' | '미상'>(caseRow.cat_sex ?? '미상')
  const [neutered, setNeutered] = useState(caseRow.neutered ?? true)
  const [earTipped, setEarTipped] = useState(caseRow.ear_tipped ?? false)
  const [surgeryNote, setSurgeryNote] = useState(caseRow.surgery_note ?? '')
  const [releasePlannedAt, setReleasePlannedAt] = useState(() =>
    plusDaysFromInput(nowInput(), releaseAfterSurgeryDays),
  )
  const [releasePlace, setReleasePlace] = useState(caseRow.release_place || caseRow.address || caseRow.site_name)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const surgeryIso = fromKstInput(surgeryAt)
    if (!surgeryIso) return setError('수술 일시를 입력하세요.')
    const releaseIso = releasePlannedAt ? fromKstInput(releasePlannedAt) : null
    if (releasePlannedAt && !releaseIso) return setError('방사 예정 일시를 다시 확인하세요.')
    if (releaseIso && releaseIso < surgeryIso) return setError('방사 예정 일시는 수술 일시보다 늦어야 합니다.')
    setBusy(true)
    const payload: Record<string, unknown> = {
      surgery_at: surgeryIso,
      cat_sex: catSex,
      neutered,
      ear_tipped: earTipped,
      surgery_note: surgeryNote.trim(),
      release_planned_at: releaseIso,
      release_place: releasePlace.trim(),
    }
    const err = await onSubmit(payload)
    if (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <ActionSheet title="수술 완료 기록" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm leading-relaxed text-slate-600">
          수술 결과를 기록하면 상태가 <b className="text-slate-800">‘방사 대기’</b>로 바뀌고 방사 예정 일정이 자동으로
          만들어집니다.
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="수술 일시" required>
            <input
              className="input"
              type="datetime-local"
              value={surgeryAt}
              onChange={(e) => {
                setSurgeryAt(e.target.value)
                if (e.target.value) setReleasePlannedAt(plusDaysFromInput(e.target.value, releaseAfterSurgeryDays))
              }}
            />
          </Field>
          <Field label="성별">
            <select className="input" value={catSex} onChange={(e) => setCatSex(e.target.value as '수컷' | '암컷' | '미상')}>
              <option value="미상">미상</option>
              <option value="수컷">수컷</option>
              <option value="암컷">암컷</option>
            </select>
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              checked={neutered}
              onChange={(e) => setNeutered(e.target.checked)}
            />
            중성화 수술 완료
          </label>
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              checked={earTipped}
              onChange={(e) => setEarTipped(e.target.checked)}
            />
            귀 표식 (TNR 컷)
          </label>
        </div>

        <Field label="수술 메모 (선택)">
          <input
            className="input"
            value={surgeryNote}
            onChange={(e) => setSurgeryNote(e.target.value)}
            placeholder="예: 건강 상태 양호, 항생제 처방"
          />
        </Field>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="방사 예정 일시" hint={`기본: 수술 후 ${releaseAfterSurgeryDays}일`}>
            <input
              className="input"
              type="datetime-local"
              value={releasePlannedAt}
              onChange={(e) => setReleasePlannedAt(e.target.value)}
            />
          </Field>
          <Field label="방사 장소">
            <input className="input" value={releasePlace} onChange={(e) => setReleasePlace(e.target.value)} />
          </Field>
        </div>

        <SheetError error={error} />
        <div className="flex gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-secondary flex-1">취소</button>
          <button type="submit" disabled={busy} className="btn btn-primary flex-[2]">{busy ? '처리 중…' : '수술 완료 저장'}</button>
        </div>
      </form>
    </ActionSheet>
  )
}

/* ============================================================
   6) 방사 완료
   ============================================================ */

function ReleaseSheet({
  caseRow,
  trap,
  onClose,
  onSubmit,
}: {
  caseRow: TnrCase
  trap: TrapLite | null
  onClose: () => void
  onSubmit: (payload: Record<string, unknown>) => Promise<string | null>
}) {
  const [releasedAt, setReleasedAt] = useState(() => nowInput())
  const [releasePlace, setReleasePlace] = useState(caseRow.release_place || caseRow.address || caseRow.site_name)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const releasedIso = fromKstInput(releasedAt)
    if (!releasedIso) return setError('방사 일시를 입력하세요.')
    if (!releasePlace.trim()) return setError('방사 장소를 입력하세요.')
    setBusy(true)
    const err = await onSubmit({ released_at: releasedIso, release_place: releasePlace.trim(), note: note.trim() })
    if (err) {
      setError(err)
      setBusy(false)
    }
  }

  const trapAtHospital = caseRow.trap_left_at_hospital && trap?.status === '병원 보관'

  return (
    <ActionSheet title="방사 완료 (종결)" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm leading-relaxed text-slate-600">
          방사 완료를 기록하면 TNR 건이 <b className="text-slate-800">‘방사 완료’</b>로 종결됩니다. 종결 후에는 되돌릴 수
          없습니다.
        </p>
        <Field label="방사 일시" required>
          <input className="input" type="datetime-local" value={releasedAt} onChange={(e) => setReleasedAt(e.target.value)} />
        </Field>
        <Field label="방사 장소" required>
          <input className="input" value={releasePlace} onChange={(e) => setReleasePlace(e.target.value)} />
        </Field>
        <Field label="메모 (선택)">
          <textarea
            className="input"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="예: 건강하게 잘 돌아감"
          />
        </Field>
        {trapAtHospital && (
          <div className="rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2.5 text-sm leading-relaxed text-violet-900">
            포획틀({trap?.code})이 병원에 보관 중입니다. 방사 완료 시 <b>내일 오전 10시</b>로 ‘포획틀 회수’ 일정이 자동
            생성됩니다.
          </div>
        )}
        <SheetError error={error} />
        <div className="flex gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-secondary flex-1">취소</button>
          <button type="submit" disabled={busy} className="btn btn-primary flex-[2]">{busy ? '처리 중…' : '방사 완료·종결'}</button>
        </div>
      </form>
    </ActionSheet>
  )
}

/* ============================================================
   7) 종결·취소
   ============================================================ */

function CloseSheet({
  caseRow,
  trap,
  onClose,
  onSubmit,
}: {
  caseRow: TnrCase
  trap: TrapLite | null
  onClose: () => void
  onSubmit: (payload: Record<string, unknown>, isWithdraw: boolean) => Promise<string | null>
}) {
  const canWithdraw = caseRow.status === '설치 예정' || caseRow.status === '포획 대기'
  const [status, setStatus] = useState<'취소' | '미포획 종결'>(canWithdraw ? '미포획 종결' : '취소')
  const [reason, setReason] = useState('')
  const [at, setAt] = useState(() => nowInput())
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!reason.trim()) return setError(status === '미포획 종결' ? '철수 사유를 입력하세요.' : '취소 사유를 입력하세요.')
    const iso = fromKstInput(at)
    if (!iso) return setError('처리 일시를 입력하세요.')
    setBusy(true)
    const isWithdraw = status === '미포획 종결'
    const payload: Record<string, unknown> = isWithdraw
      ? { at: iso, note: reason.trim() }
      : { status: '취소', reason: reason.trim(), at: iso }
    const err = await onSubmit(payload, isWithdraw)
    if (err) {
      setError(err)
      setBusy(false)
    }
  }

  const trapMoves =
    trap && trap.current_case_id === caseRow.id
      ? trap.status === '병원 보관'
        ? `병원에 보관 중인 포획틀(${trap.code})은 내일 오전 10시 ‘포획틀 회수’ 일정이 자동 생성됩니다.`
        : trap.status === '설치됨' || trap.status === '회수·운반 중'
          ? `현장의 포획틀(${trap.code})은 ‘세척 중’으로 바뀌고 세척·소독 일정이 자동 생성됩니다.`
          : null
      : null

  return (
    <ActionSheet title="TNR 건 종결·취소" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="처리 구분" required>
          <div className="grid grid-cols-2 gap-2">
            {canWithdraw && (
              <button
                type="button"
                onClick={() => setStatus('미포획 종결')}
                className={`min-h-[44px] rounded-xl border px-3 text-sm font-bold transition ${
                  status === '미포획 종결'
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                미포획 철수·종결
              </button>
            )}
            <button
              type="button"
              onClick={() => setStatus('취소')}
              className={`min-h-[44px] rounded-xl border px-3 text-sm font-bold transition ${
                status === '취소'
                  ? 'border-rose-600 bg-rose-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              } ${canWithdraw ? '' : 'col-span-2'}`}
            >
              취소 종결
            </button>
          </div>
        </Field>

        <Field label={status === '미포획 종결' ? '철수 사유' : '취소 사유'} required>
          <textarea
            className="input"
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={
              status === '미포획 종결'
                ? '예: 3일간 점검했으나 포획 없음, 주민 요청으로 철수'
                : '예: 중복 신고, 주민이 직접 해결'
            }
          />
        </Field>

        <Field label="처리 일시" required>
          <input className="input" type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} />
        </Field>

        {trapMoves && (
          <div className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-sm leading-relaxed text-sky-900">
            {trapMoves}
          </div>
        )}
        {status === '취소' && (
          <p className="text-xs leading-relaxed text-slate-500">
            취소하면 연결된 예정 일정이 모두 취소됩니다. 이미 진행한 기록은 남아 있습니다.
          </p>
        )}

        <SheetError error={error} />
        <div className="flex gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-secondary flex-1">닫기</button>
          <button type="submit" disabled={busy} className={`flex-[2] ${status === '취소' ? 'btn btn-danger' : 'btn btn-primary'}`}>
            {busy ? '처리 중…' : status === '미포획 종결' ? '미포획 종결하기' : '취소 처리하기'}
          </button>
        </div>
      </form>
    </ActionSheet>
  )
}

/* ============================================================
   8) 포획틀 회수
   ============================================================ */

function RecoverSheet({
  trap,
  onClose,
  onSubmit,
}: {
  trap: TrapLite
  onClose: () => void
  onSubmit: (memo: string) => Promise<string | null>
}) {
  const [memo, setMemo] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    const err = await onSubmit(memo.trim())
    if (err) {
      setError(err)
      setBusy(false)
    }
  }

  return (
    <ActionSheet title="포획틀 회수" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm leading-relaxed text-slate-600">
          포획틀 <b className="text-slate-800">{trap.code}</b>
          {trap.current_location ? ` (${trap.current_location})` : ''}을 회수 처리할까요? 상태가 <b>‘세척 중’</b>으로
          바뀌고 세척·소독 일정이 생깁니다.
        </p>
        <Field label="메모 (선택)">
          <input className="input" value={memo} onChange={(e) => setMemo(e.target.value)} placeholder="예: 병원에서 회수 완료" />
        </Field>
        <SheetError error={error} />
        <div className="flex gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="btn btn-secondary flex-1">닫기</button>
          <button type="submit" disabled={busy} className="btn btn-primary flex-[2]">{busy ? '처리 중…' : '회수 처리'}</button>
        </div>
      </form>
    </ActionSheet>
  )
}
