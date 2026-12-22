'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { EventDetailSheet } from './EventDetailSheet'
import { EventTypeIcon } from './EventCard'
import { Icon } from './Icons'
import { EmptyState } from './ui'
import { completeEventAction } from '@/lib/actions/events'
import { EVENT_TYPE_STYLE, WORKFLOW_EVENT_TYPES } from '@/lib/constants'
import { fmtEventTime, relativeText } from '@/lib/format'
import type { CaseLite, EventView, Profile } from '@/lib/types'

type Props = {
  overdue: EventView[]
  todayPending: EventView[]
  todayCompleted: number
  nowIso: string
  profiles: Profile[]
  cases: CaseLite[]
}

export function TodayList({ overdue, todayPending, todayCompleted, nowIso, profiles, cases }: Props) {
  const router = useRouter()
  const [selected, setSelected] = useState<EventView | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const tasks = [...overdue, ...todayPending]
  const overdueIds = new Set(overdue.map((e) => e.id))

  async function quickComplete(ev: EventView) {
    setBusyId(ev.id)
    setError(null)
    const res = await completeEventAction(ev.id)
    if (!res.ok) {
      setError(res.error)
      setBusyId(null)
      return
    }
    router.refresh()
  }

  if (tasks.length === 0) {
    return (
      <>
        <EmptyState
          icon="check"
          title="지금 처리할 일정이 없습니다"
          description={
            todayCompleted > 0
              ? `오늘 ${todayCompleted}건의 일정을 모두 마쳤어요.`
              : '기한 지난 일정도 없고, 오늘 남은 예정 일정도 없습니다.'
          }
        />
        <EventDetailSheet
          event={selected}
          onClose={() => setSelected(null)}
          profiles={profiles}
          cases={cases}
        />
      </>
    )
  }

  return (
    <>
      {error && (
        <p role="alert" className="mx-4 mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 sm:mx-5">
          {error}
        </p>
      )}
      <ul>
        {tasks.map((ev) => {
          const isOverdue = overdueIds.has(ev.id)
          const style = EVENT_TYPE_STYLE[ev.type]
          const isWorkflow =
            ev.auto && WORKFLOW_EVENT_TYPES.includes(ev.type) && !!ev.case_id
          const isFollowUpWithLog = ev.type === '후속 연락' && !!ev.log_id
          return (
            <li
              key={ev.id}
              className={`flex items-start gap-3 border-b border-slate-100 px-4 py-3 last:border-0 sm:px-5 ${
                isOverdue ? 'bg-rose-50/60' : ''
              }`}
            >
              <span className={`mt-0.5 h-10 w-1 shrink-0 rounded-full ${isOverdue ? 'bg-rose-500' : style.dot}`} />
              <EventTypeIcon type={ev.type} />
              <button
                type="button"
                onClick={() => setSelected(ev)}
                className="min-w-0 flex-1 text-left"
              >
                <p className="text-[14px] font-bold leading-snug text-slate-900">{ev.title}</p>
                <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs">
                  <span className={`font-bold ${isOverdue ? 'text-rose-600' : 'text-slate-700'}`}>
                    {isOverdue
                      ? `${relativeText(ev.starts_at, nowIso)} · ${fmtEventTime(ev.starts_at, nowIso)}`
                      : fmtEventTime(ev.starts_at, nowIso)}
                  </span>
                  <span className={style.text}>· {ev.type}</span>
                  {ev.case && (
                    <span className="text-slate-500">
                      · {ev.case.case_no} {ev.case.site_name}
                    </span>
                  )}
                  {ev.assignee && <span className="text-slate-500">· {ev.assignee.name}</span>}
                </p>
              </button>
              <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                {isWorkflow && ev.case_id ? (
                  <Link href={`/tnr/${ev.case_id}`} className="btn btn-secondary btn-sm">
                    열기
                  </Link>
                ) : isFollowUpWithLog ? (
                  <button
                    type="button"
                    onClick={() => setSelected(ev)}
                    className="btn btn-primary btn-sm"
                  >
                    처리
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === ev.id}
                    onClick={() => quickComplete(ev)}
                    className="btn btn-primary btn-sm"
                  >
                    <Icon name="check" className="h-3.5 w-3.5" />
                    {busyId === ev.id ? '…' : '완료'}
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      {todayCompleted > 0 && (
        <p className="border-t border-slate-100 px-4 py-2.5 text-xs text-slate-400 sm:px-5">
          오늘 완료한 일정 {todayCompleted}건
        </p>
      )}
      <EventDetailSheet
        event={selected}
        onClose={() => setSelected(null)}
        profiles={profiles}
        cases={cases}
      />
    </>
  )
}
