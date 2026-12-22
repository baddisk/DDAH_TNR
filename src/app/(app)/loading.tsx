/**
 * 앱 내부 페이지 이동 시 즉시 표시되는 스켈레톤.
 * 서버에서 데이터를 불러오는 동안 레이아웃이 튀지 않고 "불러오는 중"임을 보여줍니다.
 */
export default function AppLoading() {
  return (
    <div className="animate-pulse space-y-5" aria-busy="true" aria-label="불러오는 중">
      {/* 헤더 */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-2">
          <div className="h-4 w-24 rounded-md bg-slate-200" />
          <div className="h-7 w-48 rounded-lg bg-slate-200 sm:w-64" />
          <div className="h-4 w-56 rounded-md bg-slate-200/80 sm:w-80" />
        </div>
        <div className="h-11 w-24 rounded-xl bg-slate-200" />
      </div>

      {/* 요약 카드 4개 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card p-4">
            <div className="flex items-center justify-between">
              <div className="h-3 w-16 rounded bg-slate-200" />
              <div className="h-8 w-8 rounded-xl bg-slate-200" />
            </div>
            <div className="mt-3 h-7 w-12 rounded bg-slate-200" />
            <div className="mt-2 h-3 w-24 rounded bg-slate-200/80" />
          </div>
        ))}
      </div>

      {/* 본문 2단 */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="card space-y-3 p-4 sm:p-5 lg:col-span-2">
          <div className="h-5 w-32 rounded bg-slate-200" />
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-center gap-3 rounded-xl border border-slate-100 p-3">
              <div className="h-10 w-10 shrink-0 rounded-xl bg-slate-200" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-4 w-2/3 rounded bg-slate-200" />
                <div className="h-3 w-1/2 rounded bg-slate-200/80" />
              </div>
              <div className="h-8 w-16 rounded-lg bg-slate-200" />
            </div>
          ))}
        </div>
        <div className="card space-y-3 p-4 sm:p-5">
          <div className="h-5 w-24 rounded bg-slate-200" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-2 rounded-xl border border-slate-100 p-3">
              <div className="h-4 w-3/4 rounded bg-slate-200" />
              <div className="h-3 w-full rounded bg-slate-200/80" />
              <div className="h-3 w-2/3 rounded bg-slate-200/80" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
