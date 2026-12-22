'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './Icons'

/**
 * 포획틀 관리번호 라벨 인쇄 (A4/라벨지 공용, QR 없음)
 * - 인쇄 중에만 문서 루트에 `label-print` 클래스를 붙여 앱 화면을 숨기고 라벨만 출력합니다.
 */
export function TrapLabelPrint({
  code,
  alias,
  spec,
  orgName,
}: {
  code: string
  alias?: string | null
  spec?: string | null
  orgName: string
}) {
  const [mounted, setMounted] = useState(false)
  const [overlayOpen, setOverlayOpen] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    const cleanup = () => {
      document.documentElement.classList.remove('label-print')
      setOverlayOpen(false)
    }
    window.addEventListener('afterprint', cleanup)
    return () => window.removeEventListener('afterprint', cleanup)
  }, [])

  function handlePrint() {
    setOverlayOpen(true)
    document.documentElement.classList.add('label-print')
    // 라벨 DOM 이 반영된 뒤 인쇄 대화상자를 엽니다.
    setTimeout(() => {
      window.print()
    }, 80)
  }

  return (
    <>
      <button type="button" onClick={handlePrint} className="btn btn-secondary btn-sm">
        <Icon name="print" className="h-4 w-4" />
        라벨 인쇄
      </button>
      {mounted &&
        overlayOpen &&
        createPortal(
          <div className="label-print-overlay">
            <div
              style={{
                width: '90mm',
                height: '48mm',
                boxSizing: 'border-box',
                border: '2px solid #0f172a',
                borderRadius: '6mm',
                padding: '5mm 6mm',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                color: '#0f172a',
                fontFamily: "'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif",
              }}
            >
              <div style={{ fontSize: '10pt', fontWeight: 700, letterSpacing: '-0.01em' }}>{orgName}</div>
              <div style={{ fontSize: '30pt', fontWeight: 800, lineHeight: 1.1, letterSpacing: '0.02em' }}>
                {code}
              </div>
              <div style={{ fontSize: '10.5pt', fontWeight: 600, color: '#334155' }}>
                {alias ? `별칭: ${alias}` : 'TNR 포획틀'}
                {spec ? ` · ${spec}` : ''}
              </div>
              <div style={{ fontSize: '8pt', color: '#475569' }}>
                발견 시 연락: {orgName} · TNR 일지 앱 관리번호 {code}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}
