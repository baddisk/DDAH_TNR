import Link from 'next/link'
import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icons'
import {
  CASE_STATUS_STYLE,
  LOG_STATUS_STYLE,
  TRAP_STATUS_DOT,
  TRAP_STATUS_STYLE,
} from '@/lib/constants'
import type { CaseStatus, LogStatus, TrapStatus } from '@/lib/types'

export function LogoMark({ className = 'h-9 w-9', iconClass = 'h-5 w-5' }: { className?: string; iconClass?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-sm shadow-emerald-600/25 ${className}`}
    >
      <Icon name="paw" className={iconClass} />
    </span>
  )
}

export function Avatar({ name, className = 'h-8 w-8 text-xs' }: { name: string; className?: string }) {
  const initial = (name || '?').trim().slice(0, 1)
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-emerald-100 font-bold text-emerald-800 ${className}`}
    >
      {initial}
    </span>
  )
}

export function Badge({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${className}`}
    >
      {children}
    </span>
  )
}

export function CaseStatusBadge({ status, size = 'sm' }: { status: CaseStatus; size?: 'sm' | 'md' }) {
  return (
    <Badge className={`${CASE_STATUS_STYLE[status]} ${size === 'md' ? 'px-3 py-1 text-sm' : ''}`}>{status}</Badge>
  )
}

export function TrapStatusBadge({ status, dot = false }: { status: TrapStatus; dot?: boolean }) {
  return (
    <Badge className={TRAP_STATUS_STYLE[status]}>
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${TRAP_STATUS_DOT[status]}`} />}
      {status}
    </Badge>
  )
}

export function LogStatusBadge({ status }: { status: LogStatus }) {
  return <Badge className={LOG_STATUS_STYLE[status]}>{status}</Badge>
}

export function PageHeader({
  title,
  subtitle,
  children,
}: {
  title: ReactNode
  subtitle?: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  )
}

export function EmptyState({
  icon = 'inbox',
  title,
  description,
  children,
}: {
  icon?: IconName
  title: string
  description?: string
  children?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        <Icon name={icon} className="h-6 w-6" />
      </div>
      <p className="text-sm font-semibold text-slate-700">{title}</p>
      {description && <p className="mt-1 max-w-xs text-sm text-slate-500">{description}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  )
}

export function CardHeader({
  title,
  count,
  href,
  linkLabel = '전체 보기',
  icon,
}: {
  title: string
  count?: number
  href?: string
  linkLabel?: string
  icon?: IconName
}) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5">
      <h2 className="flex items-center gap-2 text-[15px] font-bold text-slate-900">
        {icon && <Icon name={icon} className="h-[18px] w-[18px] text-emerald-600" />}
        {title}
        {typeof count === 'number' && (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">{count}</span>
        )}
      </h2>
      {href && (
        <Link href={href} className="text-xs font-semibold text-emerald-700 hover:text-emerald-800">
          {linkLabel} →
        </Link>
      )}
    </div>
  )
}

export function Field({
  label,
  required,
  hint,
  children,
  className = '',
}: {
  label: string
  required?: boolean
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={`block ${className}`}>
      <span className="label">
        {label}
        {required && <span className="ml-0.5 text-rose-500">*</span>}
      </span>
      {children}
      {hint && <span className="mt-1 block text-xs leading-relaxed text-slate-500">{hint}</span>}
    </label>
  )
}

export function Pill({
  active,
  children,
  className = '',
  ...rest
}: {
  active?: boolean
  children: ReactNode
  className?: string
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
        active
          ? 'border-emerald-600 bg-emerald-600 text-white shadow-sm'
          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}

export function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <span className="shrink-0 text-sm text-slate-500">{label}</span>
      <span className="min-w-0 text-right text-sm font-medium text-slate-900">{children}</span>
    </div>
  )
}

export function Notice({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'warn' | 'danger' | 'success'
  children: ReactNode
}) {
  const tones: Record<string, string> = {
    info: 'bg-sky-50 text-sky-800 border-sky-200',
    warn: 'bg-amber-50 text-amber-900 border-amber-200',
    danger: 'bg-rose-50 text-rose-800 border-rose-200',
    success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  }
  return <div className={`rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed ${tones[tone]}`}>{children}</div>
}

/** 서버 컴포넌트에서도 쓰는 빈 div 스타일 모음 */
export const cardClass = 'rounded-2xl border border-slate-200 bg-white shadow-sm'
