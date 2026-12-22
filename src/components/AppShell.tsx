'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icons'
import { Avatar, LogoMark } from './ui'
import { InstallHint } from './InstallHint'
import { signOutAction } from '@/lib/actions/auth'

type NavItem = { href: string; label: string; shortLabel: string; icon: IconName }

const MAIN_NAV: NavItem[] = [
  { href: '/dashboard', label: '대시보드', shortLabel: '대시보드', icon: 'home' },
  { href: '/logs', label: '통화·메시지 일지', shortLabel: '일지', icon: 'phone' },
  { href: '/calendar', label: '일정', shortLabel: '일정', icon: 'calendar' },
  { href: '/tnr', label: 'TNR 관리', shortLabel: 'TNR', icon: 'paw' },
  { href: '/traps', label: '포획틀', shortLabel: '포획틀', icon: 'inbox' },
]

const SUB_NAV: NavItem[] = [
  { href: '/stats', label: '통계·내보내기', shortLabel: '통계', icon: 'chart' },
]

function isActive(pathname: string, href: string): boolean {
  if (href === '/dashboard') return pathname === '/dashboard'
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function AppShell({
  profile,
  orgName,
  alertCount,
  children,
}: {
  profile: { id: string; name: string; role: 'admin' | 'staff' }
  orgName: string
  alertCount: number
  children: ReactNode
}) {
  const pathname = usePathname()
  const roleLabel = profile.role === 'admin' ? '관리자' : '직원'
  const settingsLabel = profile.role === 'admin' ? '설정' : '내 계정'

  const navLinkClass = (active: boolean) =>
    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
      active ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`

  return (
    <div className="app-shell-root min-h-dvh bg-slate-50">
      {/* ---------- 데스크톱 사이드바 ---------- */}
      <aside className="no-print fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="flex items-center gap-2.5 px-5 pb-4 pt-5">
          <LogoMark />
          <div className="min-w-0">
            <p className="text-[15px] font-extrabold leading-tight tracking-tight text-slate-900">TNR 일지</p>
            <p className="truncate text-[11px] text-slate-500">{orgName}</p>
          </div>
        </div>

        <div className="px-4">
          <Link href="/logs/new" className="btn btn-primary w-full">
            <Icon name="plus" className="h-4 w-4" />
            빠른 기록
          </Link>
        </div>

        <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
          {MAIN_NAV.map((item) => (
            <Link key={item.href} href={item.href} className={navLinkClass(isActive(pathname, item.href))}>
              <Icon name={item.icon} className="h-5 w-5" />
              {item.label}
            </Link>
          ))}
          <div className="my-3 border-t border-slate-100" />
          {SUB_NAV.map((item) => (
            <Link key={item.href} href={item.href} className={navLinkClass(isActive(pathname, item.href))}>
              <Icon name={item.icon} className="h-5 w-5" />
              {item.label}
            </Link>
          ))}
          <Link href="/settings" className={navLinkClass(isActive(pathname, '/settings'))}>
            <Icon name="settings" className="h-5 w-5" />
            {settingsLabel}
          </Link>
        </nav>

        <div className="border-t border-slate-100 p-4">
          <div className="flex items-center gap-2.5">
            <Avatar name={profile.name} className="h-9 w-9 text-sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-slate-900">{profile.name}</p>
              <p className="text-[11px] text-slate-500">{roleLabel}</p>
            </div>
            <form action={signOutAction}>
              <button
                type="submit"
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                title="로그아웃"
                aria-label="로그아웃"
              >
                <Icon name="logout" className="h-[18px] w-[18px]" />
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* ---------- 본문 ---------- */}
      <div className="app-content md:pl-60">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur md:px-8">
          <Link href="/dashboard" className="flex items-center gap-2 md:hidden">
            <LogoMark className="h-8 w-8 rounded-[10px]" iconClass="h-[18px] w-[18px]" />
            <span className="text-[15px] font-extrabold tracking-tight text-slate-900">TNR 일지</span>
          </Link>

          <form action="/search" method="get" className="relative hidden w-full max-w-md md:block">
            <Icon
              name="search"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              name="q"
              placeholder="일지·TNR·포획틀 검색"
              aria-label="전체 검색"
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-400 focus:bg-white focus:outline-none focus:ring-4 focus:ring-emerald-500/10"
            />
          </form>

          <div className="ml-auto flex items-center gap-1">
            <Link
              href="/dashboard#today"
              className="relative rounded-xl p-2.5 text-slate-600 transition hover:bg-slate-100"
              aria-label={alertCount > 0 ? `기한 지난 일정 ${alertCount}건` : '알림 없음'}
            >
              <Icon name="bell" />
              {alertCount > 0 && (
                <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">
                  {alertCount > 9 ? '9+' : alertCount}
                </span>
              )}
            </Link>
            <Link
              href={profile.role === 'admin' ? '/settings' : '/settings'}
              className="flex items-center gap-2 rounded-xl p-1 pr-1.5 transition hover:bg-slate-100"
              aria-label="내 계정 및 설정"
            >
              <Avatar name={profile.name} className="h-8 w-8 text-xs" />
              <span className="hidden text-sm font-semibold text-slate-700 lg:inline">{profile.name}</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-4 pb-28 pt-4 md:px-8 md:pb-12 md:pt-6">
          <InstallHint />
          {children}
        </main>
      </div>

      {/* ---------- 모바일 하단 탭 ---------- */}
      <nav className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        <div className="grid grid-cols-5">
          {MAIN_NAV.map((item) => {
            const active = isActive(pathname, item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center gap-0.5 pb-1.5 pt-2 text-[11px] font-semibold transition ${
                  active ? 'text-emerald-600' : 'text-slate-500'
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full ${
                    active ? 'bg-emerald-50' : ''
                  }`}
                >
                  <Icon name={item.icon} className="h-[22px] w-[22px]" />
                </span>
                {item.shortLabel}
              </Link>
            )
          })}
        </div>
      </nav>

      {/* ---------- 모바일 빠른 기록 FAB ---------- */}
      <Link
        href="/logs/new"
        className="no-print fixed bottom-[calc(72px+env(safe-area-inset-bottom))] right-4 z-40 flex h-12 items-center gap-1.5 rounded-full bg-emerald-600 pl-3.5 pr-4 text-sm font-bold text-white shadow-lg shadow-emerald-700/30 transition active:scale-95 md:hidden"
        aria-label="빠른 기록"
      >
        <Icon name="plus" className="h-5 w-5" />
        기록
      </Link>
    </div>
  )
}
