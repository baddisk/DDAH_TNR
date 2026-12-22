import { EVENT_TYPE_STYLE, WORKFLOW_EVENT_TYPES } from '@/lib/constants'
import { fmtDateTime, fmtEventTime, relativeText } from '@/lib/format'
import type { EventView } from '@/lib/types'
import { Icon } from './Icons'

export function EventTypeIcon({
  type,
  size = 'md',
}: {
  type: EventView['type']
  size?: 'sm' | 'md'
}) {
  const style = EVENT_TYPE_STYLE[type]
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-xl ${style.soft} ${
        size === 'sm' ? 'h-8 w-8 text-[15px]' : 'h-10 w-10 text-lg'
      }`}
      aria-hidden="true"
    >
      {style.icon}
    </span>
  )
}

/** 일정 한 줄 (목록·대시보드 공용). onClick 이 있으면 버튼으로 렌더링합니다. */
export function EventRow({
  event,
  nowIso,
  onClick,
  showFullDate = false,
}: {
  event: EventView
  nowIso?: string
  onClick?: () => void
  showFullDate?: boolean
}) {
  const now = nowIso ?? new Date().toISOString()
  const overdue =
    event.status === '예정' && new Date(event.starts_at).getTime() < new Date(now).getTime()
  const workflowPending =
    event.auto && event.status === '예정' && WORKFLOW_EVENT_TYPES.includes(event.type) && !!event.case_id
  const style = EVENT_TYPE_STYLE[event.type]

  const timeLabel = showFullDate ? fmtDateTime(event.starts_at) : fmtEventTime(event.starts_at, now)

  const className =
    'flex w-full items-start gap-3 px-4 py-3 text-left transition sm:px-5 ' +
    (onClick ? 'cursor-pointer hover:bg-slate-50 active:bg-slate-100' : '')

  const inner = (
    <>
      <EventTypeIcon type={event.type} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p
            className={`min-w-0 text-[14px] font-bold leading-snug ${
              event.status === '완료' ? 'text-slate-500 line-through decoration-slate-300' : 'text-slate-900'
            }`}
          >
            {event.title}
          </p>
          <div className="flex shrink-0 items-center gap-1">
            {event.auto && (
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-500">
                자동
              </span>
            )}
            {event.status === '완료' && (
              <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                완료
              </span>
            )}
          </div>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500">
          <span className={`inline-flex items-center gap-1 font-semibold ${overdue ? 'text-rose-600' : 'text-slate-600'}`}>
            <Icon name="clock" className="h-3.5 w-3.5" />
            {timeLabel}
          </span>
          {overdue && (
            <span className="font-bold text-rose-600">· {relativeText(event.starts_at, now)}</span>
          )}
          {event.case && (
            <span className="min-w-0 break-keep">
              · <span className="font-semibold text-slate-600">{event.case.case_no}</span> {event.case.site_name}
            </span>
          )}
          {event.assignee && <span>· {event.assignee.name}</span>}
        </div>
        {(event.location || event.notes) && (
          <p className="mt-1 line-clamp-1 text-xs text-slate-400">
            {event.location}
            {event.location && event.notes ? ' · ' : ''}
            {event.notes}
          </p>
        )}
      </div>
      {onClick && (
        <span className="mt-2 shrink-0 text-slate-300">
          {overdue ? (
            <span className="block h-2 w-2 rounded-full bg-rose-500" aria-label="기한 지남" />
          ) : workflowPending ? (
            <Icon name="arrowRight" className="h-4 w-4" />
          ) : (
            <Icon name="chevronRight" className="h-4 w-4" />
          )}
        </span>
      )}
    </>
  )

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={className} style={{ borderColor: 'transparent' }}>
        {inner}
      </button>
    )
  }
  return <div className={className}>{inner}</div>
}

/** 이벤트 유형 색상 점 */
export function EventDot({ type, className = 'h-2 w-2' }: { type: EventView['type']; className?: string }) {
  return <span className={`inline-block shrink-0 rounded-full ${EVENT_TYPE_STYLE[type].dot} ${className}`} />
}
