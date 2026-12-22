import Link from 'next/link'
import { redirect } from 'next/navigation'
import { isSupabaseConfigured } from '@/lib/supabase/server'

export const metadata = { title: '초기 설정' }

export default function SetupPage() {
  if (isSupabaseConfigured()) redirect('/dashboard')

  return (
    <div className="min-h-dvh bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="card p-6 sm:p-8">
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-600">TNR 일지 · 첫 설정</p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">
            Supabase 연결만 하면 바로 사용할 수 있습니다
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            아직 환경변수(<code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">NEXT_PUBLIC_SUPABASE_URL</code>,{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>)가 설정되지
            않았습니다. 아래 순서대로 진행하세요. (약 10분)
          </p>

          <ol className="mt-6 space-y-4 text-sm">
            <Step n={1} title="무료 Supabase 프로젝트 만들기">
              <a href="https://supabase.com" target="_blank" rel="noreferrer" className="link">
                supabase.com
              </a>{' '}
              에서 회원가입 후 <b>New project</b>를 만듭니다. Region 은 <b>ap-northeast-2 (Seoul)</b> 를 권장합니다.
            </Step>
            <Step n={2} title="데이터베이스 스키마 실행">
              프로젝트의 <b>SQL Editor</b> 에서 이 프로젝트의{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">supabase/schema.sql</code> 전체를 붙여넣고
              실행합니다. 이어서 <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">supabase/seed.sql</code>
              도 실행하면 예시 병원·포획틀이 등록됩니다.
            </Step>
            <Step n={3} title="직원 계정 2개 만들기">
              <b>Authentication → Users → Add user</b> 에서 이메일·비밀번호로 계정을 만듭니다. (이메일 인증은 끄려면{' '}
              <b>Auto Confirm User</b> 선택) <b>처음 만든 계정이 자동으로 관리자</b>가 됩니다.
            </Step>
            <Step n={4} title="환경변수 입력">
              Supabase 의 <b>Project Settings → API</b> 에서 URL 과 anon(또는 publishable) 키를 복사해, 프로젝트 폴더의{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">.env.local</code> 파일에 넣습니다.{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">.env.example</code> 을 복사해서 쓰세요.
              <pre className="mt-2 overflow-x-auto rounded-xl bg-slate-900 p-3 text-xs leading-relaxed text-slate-100">{`NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ... 또는 sb_publishable_...
SUPABASE_SERVICE_ROLE_KEY=eyJ...   # (선택) 앱에서 계정 추가용`}</pre>
            </Step>
            <Step n={5} title="개발 서버 다시 시작">
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">npm run dev</code> 를 껐다가 다시 켜면 이 화면이
              로그인 화면으로 바뀝니다.
            </Step>
          </ol>

          <div className="mt-7 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm leading-relaxed text-sky-900">
            <b>무료 배포(Vercel):</b> 코드를 GitHub 에 올린 뒤 Vercel 에서 저장소를 가져오고, 위 환경변수 2개(또는 3개)를
            입력하면 끝납니다. 자세한 내용은 프로젝트의 <b>README.md</b> 를 확인하세요.
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between px-2 text-xs text-slate-400">
          <span>TNR 일지 · 보호소 업무관리</span>
          <Link href="/setup" className="hover:text-slate-600">
            설정을 마쳤다면 이 페이지를 새로고침하세요
          </Link>
        </div>
      </div>
    </div>
  )
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3.5">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-xs font-bold text-white">
        {n}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-bold text-slate-900">{title}</p>
        <div className="mt-1 leading-relaxed text-slate-600">{children}</div>
      </div>
    </li>
  )
}
