import { redirect } from 'next/navigation'
import { isSupabaseConfigured } from '@/lib/supabase/server'
import { LogoMark } from '@/components/ui'
import { LoginForm } from './LoginForm'

export const metadata = { title: '로그인' }

const FEATURES = [
  {
    title: '30초 안에 끝나는 통화·메시지 일지',
    desc: '기록하면서 후속 일정까지 한 번에 잡고, 오늘 할 일은 로그인 직후 한 화면에.',
  },
  {
    title: 'TNR 5단계 자동 일정',
    desc: '설치 → 포획·수거 → 병원 이송 → 수술 → 방사. 버튼 한 번이면 다음 일정이 자동으로 잡힙니다.',
  },
  {
    title: '포획틀 한 대도 중복·분실 없이',
    desc: '관리번호별 상태·위치·이력을 실시간으로 보고, 중복 배정은 시스템이 막습니다.',
  },
]

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  if (!isSupabaseConfigured()) redirect('/setup')
  const sp = await searchParams
  const notice =
    sp.error === 'link'
      ? '링크가 만료되었거나 올바르지 않습니다. 비밀번호 찾기를 다시 진행해 주세요.'
      : undefined

  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-[1.05fr_1fr]">
      {/* 브랜드 패널 (데스크톱) */}
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-emerald-700 via-emerald-800 to-teal-900 p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-teal-400/15 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15 text-white ring-1 ring-white/20">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden="true">
              <ellipse cx="6.2" cy="11.3" rx="2.1" ry="2.6" />
              <ellipse cx="10" cy="6.7" rx="2.2" ry="2.8" />
              <ellipse cx="14.6" cy="6.7" rx="2.2" ry="2.8" />
              <ellipse cx="18.4" cy="11.3" rx="2.1" ry="2.6" />
              <path d="M12.3 12c-2.7 0-5 2.3-5 4.6 0 1.5 1.2 2.4 2.7 2.4.9 0 1.5-.4 2.3-.4s1.4.4 2.3.4c1.5 0 2.7-.9 2.7-2.4 0-2.3-2.3-4.6-5-4.6z" />
            </svg>
          </span>
          <div>
            <p className="text-lg font-extrabold tracking-tight">TNR 일지</p>
            <p className="text-xs text-emerald-100/80">보호소 업무관리</p>
          </div>
        </div>

        <div className="relative z-10 my-auto max-w-md">
          <p className="text-sm font-bold tracking-widest text-emerald-200">TRAP · NEUTER · RETURN</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-[1.2] tracking-tight">
            보호소의 하루를
            <br />
            한 곳에 모읍니다.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-emerald-50/85">
            통화·문자 기록부터 TNR 일정, 포획틀 재고까지. 휴대폰과 PC 어디서나 같은 화면으로 이어서 일하세요.
          </p>

          <ul className="mt-9 space-y-5">
            {FEATURES.map((f) => (
              <li key={f.title} className="flex items-start gap-3.5">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/20">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M20 6 9 17l-5-5" />
                  </svg>
                </span>
                <div>
                  <p className="text-[15px] font-bold">{f.title}</p>
                  <p className="mt-0.5 text-sm leading-relaxed text-emerald-100/75">{f.desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative z-10 text-xs text-emerald-200/60">
          Next.js + Supabase + Vercel 무료 요금제로 운영됩니다
        </p>
      </section>

      {/* 로그인 폼 */}
      <section className="flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <LogoMark className="h-11 w-11 rounded-2xl" iconClass="h-6 w-6" />
            <div>
              <p className="text-lg font-extrabold tracking-tight text-slate-900">TNR 일지</p>
              <p className="text-xs text-slate-500">보호소 업무관리</p>
            </div>
          </div>

          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">다시 만나서 반가워요</h2>
          <p className="mt-1.5 text-sm text-slate-500">관리자가 발급한 계정으로 로그인하세요.</p>

          <div className="mt-7">
            <LoginForm notice={notice} />
          </div>

          <p className="mt-8 text-center text-xs leading-relaxed text-slate-400">
            계정은 관리자가 발급합니다. (회원가입 없음)
            <br />
            휴대폰·PC 브라우저에서 같은 주소로 접속하세요.
          </p>
        </div>
      </section>
    </div>
  )
}
