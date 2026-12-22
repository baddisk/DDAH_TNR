export const metadata = { title: '오프라인' }

export default function OfflinePage() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-slate-50 px-4">
      <div className="card w-full max-w-sm p-6 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
            <path d="M2 2l20 20" />
            <path d="M8.5 16.5a5 5 0 0 1 7 0" />
            <path d="M5 12.9a10 10 0 0 1 3.5-2.4" />
            <path d="M15.5 10.5A10 10 0 0 1 19 12.9" />
            <path d="M2 8.8a15 15 0 0 1 4.2-2.8" />
            <path d="M10.7 5.1A15 15 0 0 1 22 8.8" />
            <path d="M12 20h.01" />
          </svg>
        </div>
        <h1 className="text-lg font-bold text-slate-900">인터넷 연결이 끊어졌습니다</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          현재 오프라인 상태입니다. Wi-Fi 또는 모바일 데이터가 연결되면 다시 시도해 주세요.
          <br />
          입력 중이던 내용은 저장되지 않으니, 연결 후 다시 작성해 주세요.
        </p>
        <a href="/dashboard" className="btn btn-primary mt-5 w-full">
          다시 시도
        </a>
      </div>
    </div>
  )
}
