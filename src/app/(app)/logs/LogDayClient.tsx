'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'
import { FormMessage } from '@/components/Sheet'
import { Icon } from '@/components/Icons'
import { EmptyState, LogStatusBadge } from '@/components/ui'
import { saveDailyNoteAction } from '@/lib/actions/logs'
import {
  fmtDateKeyWithYear,
  fmtDateTime,
  fmtTime,
  kstTimeKey,
  maskPhone,
} from '@/lib/format'
import type { Category, Channel, ContactLog, Direction, LogStatus } from '@/lib/types'

export type DayLog = {
  id: string
  occurred_at: string
  channel: Channel
  direction: Direction
  contact_name: string | null
  contact_phone: string | null
  category: Category
  content: string
  status: LogStatus
  assigneeName: string
  caseLabel: string
  caseId: string | null
  followUpAt: string | null
  followUpDone: boolean
}

const CHANNEL_EMOJI: Record<string, string> = {
  전화: '📞',
  문자: '💬',
  카카오톡: '💬',
  방문: '🚪',
  기타: '📝',
}

export function LogDayClient({
  dateKey,
  todayKey,
  logs,
  note,
  noteUpdatedByName,
}: {
  dateKey: string
  todayKey: string
  logs: DayLog[]
  note: string
  noteUpdatedByName?: string | null
}) {
  const [noteText, setNoteText] = useState(note)
  const [savedNote, setSavedNote] = useState(note)
  const [noteBusy, setNoteBusy] = useState(false)
  const [noteMsg, setNoteMsg] = useState<'saved' | null>(null)
  const [noteError, setNoteError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const dirty = noteText !== savedNote

  function buildSummary(): string {
    const lines: string[] = []
    lines.push(`[${fmtDateKeyWithYear(dateKey)} 업무 일지]`)
    lines.push('')
    if (logs.length === 0) {
      lines.push('(기록된 통화·메시지 없음)')
    } else {
      for (const log of logs) {
        const who = [log.contact_name, log.contact_phone ? maskPhone(log.contact_phone) : '']
          .filter(Boolean)
          .join(' ')
        lines.push(
          `- ${fmtTime(log.occurred_at)} [${log.channel} ${log.direction}] ${log.category}${log.status !== '완료' ? ` (${log.status})` : ''}${who ? ` · ${who}` : ''}`,
        )
        for (const row of log.content.split(/\r?\n/)) {
          if (row.trim()) lines.push(`  ${row}`)
        }
        if (log.followUpAt) {
          lines.push(`  → 후속 일정: ${fmtDateTime(log.followUpAt)}${log.followUpDone ? ' (완료)' : ''}`)
        }
      }
    }
    if (noteText.trim()) {
      lines.push('')
      lines.push('[오늘 업무 메모]')
      lines.push(noteText.trim())
    }
    return lines.join('\n')
  }

  async function handleCopy() {
    const text = buildSummary()
    let ok = false
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text)
        ok = true
      }
    } catch {
      ok = false
    }
    if (!ok) {
      try {
        const ta = document.createElement('textarea')
        ta.value = text
        ta.style.position = 'fixed'
        ta.style.opacity = '0'
        document.body.appendChild(ta)
        ta.select()
        ok = document.execCommand('copy')
        document.body.removeChild(ta)
      } catch {
        ok = false
      }
    }
    if (ok) {
      setCopied(true)
      if (copyTimer.current) clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopied(false), 2500)
    } else {
      window.prompt('아래 내용을 복사해 주세요.', text)
    }
  }

  async function handleSaveNote() {
    setNoteBusy(true)
    setNoteError(null)
    setNoteMsg(null)
    const res = await saveDailyNoteAction(dateKey, noteText)
    setNoteBusy(false)
    if (!res.ok) {
      setNoteError(res.error)
      return
    }
    setSavedNote(noteText)
    setNoteMsg('saved')
  }

  return (
    <div className="space-y-5">
      {/* ---------- 일지 목록 ---------- */}
      <section className="card print-area overflow-hidden">
        <div className="hidden px-5 pb-2 pt-5 print:block">
          <h2 className="text-lg font-extrabold text-slate-900">통화·메시지 일지</h2>
          <p className="text-sm text-slate-600">{fmtDateKeyWithYear(dateKey)}</p>
        </div>

        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
          <p className="text-sm font-semibold text-slate-700">
            {fmtDateKeyWithYear(dateKey)} <span className="ml-1 text-slate-400">· {logs.length}건</span>
          </p>
          <div className="flex items-center gap-1.5">
            {copied && (
              <span role="status" className="mr-1 text-xs font-bold text-emerald-700">
                복사되었습니다
              </span>
            )}
            <button type="button" onClick={handleCopy} className="btn btn-secondary btn-sm">
              <Icon name="copy" className="h-3.5 w-3.5" />
              오늘 업무 요약 복사
            </button>
            <button type="button" onClick={() => window.print()} className="btn btn-secondary btn-sm">
              <Icon name="print" className="h-3.5 w-3.5" />
              인쇄
            </button>
          </div>
        </div>

        {logs.length === 0 ? (
          <EmptyState
            icon="phone"
            title="이 날 기록된 일지가 없습니다"
            description="통화·문자·방문 내용을 남기면 시간순으로 이곳에 모입니다."
          >
            <Link href={`/logs/new?date=${dateKey}`} className="btn btn-primary btn-sm no-print">
              <Icon name="plus" className="h-4 w-4" />
              이 날 일지 작성
            </Link>
          </EmptyState>
        ) : (
          <ul className="divide-y divide-slate-100">
            {logs.map((log) => (
              <li key={log.id} className="print-break-avoid px-4 py-3.5 sm:px-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="text-sm font-extrabold tabular-nums text-slate-900">{fmtTime(log.occurred_at)}</span>
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-bold text-slate-600">
                      {CHANNEL_EMOJI[log.channel] ?? '📝'} {log.channel} · {log.direction}
                    </span>
                    <span className="rounded-md bg-emerald-50 px-1.5 py-0.5 font-semibold text-emerald-800">
                      {log.category}
                    </span>
                    <LogStatusBadge status={log.status} />
                  </div>
                  <Link
                    href={`/logs/${log.id}`}
                    className="no-print rounded-lg px-2.5 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-50"
                  >
                    상세·수정 →
                  </Link>
                </div>

                <p className="mt-1.5 text-sm font-bold text-slate-900">
                  {log.contact_name || '이름 없음'}
                  {log.contact_phone && (
                    <span className="ml-2 text-xs font-medium text-slate-500">{maskPhone(log.contact_phone)}</span>
                  )}
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">
                  {log.content}
                </p>

                {(log.assigneeName || log.caseLabel || log.followUpAt) && (
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    {log.assigneeName && (
                      <span className="inline-flex items-center gap-1">
                        <Icon name="user" className="h-3.5 w-3.5" />
                        {log.assigneeName}
                      </span>
                    )}
                    {log.caseLabel && (
                      <Link href={`/tnr/${log.caseId}`} className="font-semibold text-emerald-700 hover:underline">
                        {log.caseLabel}
                      </Link>
                    )}
                    {log.followUpAt && (
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          log.followUpDone ? 'text-slate-400' : 'text-amber-700'
                        }`}
                      >
                        <Icon name="clock" className="h-3.5 w-3.5" />
                        후속 {fmtDateTime(log.followUpAt)}
                        {log.followUpDone ? ' (완료)' : ''}
                      </span>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ---------- 오늘 업무 메모 ---------- */}
      <section className="card print-area no-print overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
          <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
            <Icon name="edit" className="h-[18px] w-[18px] text-emerald-600" />
            오늘 업무 메모
          </h2>
          {noteUpdatedByName && (
            <span className="text-xs text-slate-400">마지막 수정: {noteUpdatedByName}</span>
          )}
        </div>
        <div className="space-y-3 p-4 sm:p-5">
          <textarea
            className="input min-h-[110px]"
            rows={4}
            value={noteText}
            onChange={(e) => {
              setNoteText(e.target.value)
              setNoteMsg(null)
            }}
            placeholder="오늘 있었던 일, 인계 사항, 특이사항을 자유롭게 적어 두세요. (예: ○○리 포획틀 오후 4시 점검 예정, 내일 병원 방문 필요)"
          />
          <FormMessage error={noteError} />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500">
              {dirty ? (
                <span className="font-semibold text-amber-700">저장되지 않은 변경 사항이 있습니다.</span>
              ) : noteMsg === 'saved' ? (
                <span className="font-semibold text-emerald-700">저장되었습니다.</span>
              ) : (
                '날짜별 메모는 하루에 하나씩 저장됩니다.'
              )}
            </span>
            <button
              type="button"
              onClick={handleSaveNote}
              disabled={noteBusy || !dirty}
              className="btn btn-primary btn-sm shrink-0"
            >
              {noteBusy ? '저장 중…' : '메모 저장'}
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

export type { ContactLog }
