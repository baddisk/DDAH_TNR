import type { Metadata, Viewport } from 'next'
import './globals.css'
import { PwaRegister } from '@/components/PwaRegister'

export const metadata: Metadata = {
  title: { default: 'TNR 일지 · 보호소 업무관리', template: '%s · TNR 일지' },
  description:
    '동물보호소의 통화·메시지 일지, TNR(포획→중성화→방사) 일정, 포획틀 재고를 한 곳에서 관리하는 모바일 우선 웹앱',
  applicationName: 'TNR 일지',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'TNR 일지',
  },
  formatDetection: { telephone: false },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  themeColor: '#059669',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        {children}
        <PwaRegister />
      </body>
    </html>
  )
}
