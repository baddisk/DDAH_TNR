'use client'

import { useEffect, useState } from 'react'
import { Icon } from './Icons'

type BIPEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const STORAGE_KEY = 'tnr_install_hint_dismissed'

/** 휴대폰에서 앱처럼 설치(홈 화면 추가)하도록 1회 안내 */
export function InstallHint() {
  const [mode, setMode] = useState<'ios' | 'android' | null>(null)
  const [deferred, setDeferred] = useState<BIPEvent | null>(null)

  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY) === '1') return
    } catch {
      return
    }
    const nav = window.navigator as Navigator & { standalone?: boolean }
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true
    if (standalone) return

    const ua = navigator.userAgent
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && 'ontouchstart' in window)
    const isAndroid = /Android/.test(ua)
    if (!isIOS && !isAndroid) return

    setMode(isIOS ? 'ios' : 'android')

    const onPrompt = (e: Event) => {
      e.preventDefault()
      setDeferred(e as BIPEvent)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)
    return () => window.removeEventListener('beforeinstallprompt', onPrompt)
  }, [])

  const dismiss = () => {
    try {
      localStorage.setItem(STORAGE_KEY, '1')
    } catch {
      /* ignore */
    }
    setMode(null)
  }

  if (!mode) return null

  const install = async () => {
    if (!deferred) return
    await deferred.prompt()
    const choice = await deferred.userChoice
    if (choice.outcome === 'accepted') dismiss()
    setDeferred(null)
  }

  return (
    <div className="no-print mb-4 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3">
      <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
        <Icon name="install" className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-bold text-emerald-900">휴대폰 홈 화면에 앱처럼 추가하세요</p>
        {mode === 'ios' ? (
          <p className="mt-0.5 text-[13px] leading-relaxed text-emerald-900/80">
            Safari 하단의 <span className="font-semibold">공유(⬆︎)</span> 버튼을 누르고{' '}
            <span className="font-semibold">‘홈 화면에 추가’</span>를 선택하면 앱처럼 열립니다.
          </p>
        ) : deferred ? (
          <div className="mt-1.5">
            <button type="button" onClick={install} className="btn btn-primary btn-sm">
              홈 화면에 설치
            </button>
          </div>
        ) : (
          <p className="mt-0.5 text-[13px] leading-relaxed text-emerald-900/80">
            Chrome 오른쪽 위 <span className="font-semibold">⋮ 메뉴</span> →{' '}
            <span className="font-semibold">‘앱 설치’</span> 또는 <span className="font-semibold">‘홈 화면에 추가’</span>를
            선택하세요.
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={dismiss}
        className="rounded-lg p-1.5 text-emerald-800/60 hover:bg-emerald-100 hover:text-emerald-900"
        aria-label="설치 안내 닫기"
      >
        <Icon name="x" className="h-4 w-4" />
      </button>
    </div>
  )
}
