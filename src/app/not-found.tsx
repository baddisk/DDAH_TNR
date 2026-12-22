import Link from 'next/link'
import { LogoMark } from '@/components/ui'

export default function NotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 px-4">
      <div className="card w-full max-w-sm p-6 text-center">
        <LogoMark className="mx-auto mb-4 h-12 w-12 rounded-2xl" iconClass="h-6 w-6" />
        <p className="text-sm font-bold text-emerald-600">404</p>
        <h1 className="mt-1 text-lg font-extrabold text-slate-900">페이지를 찾을 수 없습니다</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          주소가 바뀌었거나 삭제된 자료입니다. 대시보드로 돌아가 다시 시도해 주세요.
        </p>
        <Link href="/dashboard" className="btn btn-primary mt-5 w-full">
          대시보드로 가기
        </Link>
      </div>
    </div>
  )
}
