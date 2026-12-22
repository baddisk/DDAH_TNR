# TNR 일지 — 동물보호소 통화·메시지 일지 & TNR 통합관리

소규모 동물보호소(2~5명)가 스마트폰과 PC에서 함께 쓰는 **모바일 우선 PWA**입니다.
통화·메시지 일지, 후속 일정, 통합 캘린더, TNR 5단계 관리(자동 일정), 포획틀 재고·이력, 대시보드, CSV 내보내기, 아침 요약을 한 곳에서 처리합니다.

- **기술 스택**: Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS · Supabase (PostgreSQL/Auth/RLS/RPC) · Vercel
- **비용**: Supabase 무료 플랜 + Vercel Hobby(무료) + Resend 무료(선택) → **0원으로 시작 가능**
- **언어/시간대**: 한국어 UI, 모든 날짜·시간은 **KST(UTC+9)** 기준

---

## 1. 주요 기능

| 영역 | 내용 |
|---|---|
| **대시보드("오늘")** | 요약 카드 4개(오늘 일정·기한 지남·설치 중 포획틀·미처리 연락), 오늘 할 일(기한 지난 항목 빨간색 우선 → 시간순, 완료/열기), 설치 중 포획틀(경과 시간·다음 점검·24시간 이상 무변동 강조), 최근 일지 5건 |
| **통화·메시지 일지** | 날짜별 보기(기본, 시간순 + 하루 업무 메모 + 요약 복사 + 인쇄), 전체 목록(검색·채널·분류·상태·담당자·기간·TNR 연결 필터), 상세(원문·연결 TNR 건/일정·같은 건/전화번호 이전 이력·수정 이력), `TNR 건 만들기`·`후속 일정 잡기` |
| **일정(캘린더)** | 오늘(모바일 기본) · 목록 · 주간 · 월간(데스크톱 기본). 유형별 색상, 유형/담당자/TNR·일반 필터, 이벤트 상세 시트(완료·일정 변경·TNR 건 보기), TNR 자동 일정에 `자동` 배지 |
| **TNR 관리** | `1 TNR 건 = 1 포획틀 = 1 고양이`. 상태 탭·검색·담당자·기간 필터, 등록 → 설치 → 포획·수거 → 병원 이송 → 수술 → 방사 5단계 진행, 점검만 완료/미포획 철수/예외 종결(사유 필수), 진행 타임라인, 지연 표시, 같은 현장에 추가 |
| **포획틀** | 상태별 카운트·검색·상태 필터, 상태·위치·연결 TNR 건·세척/점검 이력·배정 기간, `세척·소독 완료`·`회수 처리`, 관리자 등록/수정/수리 필요/분실/폐기/삭제, **라벨 인쇄**(QR 없음), **중복 배정은 DB에서 차단** |
| **통계·내보내기** | 월별 일지 건수(채널·분류·상태), 신규 TNR 건 상태별·포획 성공률·평균 소요일, 포획틀 상태별 대수·가동률. CSV 내보내기(일지·TNR·포획틀·월간 요약·감사 로그) — 모두 **UTF-8 BOM** |
| **설정** | 내 계정(이름 변경), (관리자) 직원 권한/활성화·계정 추가, 병원 목록, 기본 규칙(첫 점검 간격·미포획 철수 기한·방사 대기 기간·아침 요약 시각), 최근 감사 로그 50건 |
| **알림** | 인앱: 상단 벨 배지 + 대시보드 기한 지남 강조. 이메일: 매일 아침 요약 1통(Resend 선택) |
| **PWA** | 홈 화면에 추가(manifest·아이콘·서비스 워커·오프라인 안내 페이지), 첫 로그인 후 설치 안내 1회 |

**역할**
- **관리자(admin)**: 모든 기능 + 직원 관리, 병원·기본 규칙 설정, 포획틀 등록/상태 변경/삭제, 감사 로그 조회
- **직원(staff)**: 일지·일정·TNR·포획틀 전체 조회·작성·수정, 후속 연락 완료, `세척·소독 완료`·회수 처리

**MVP에서 제외한 것**: 공개 회원가입, 사진 첨부, QR 스캔, 오프라인 동기화, 네이티브 앱, 입양·입소동물 관리, 카카오톡/문자 푸시.

---

## 2. 폴더 구조

```text
tnr-app/
├─ src/
│  ├─ app/
│  │  ├─ (app)/                 # 로그인 후 화면 (사이드바/하단탭 셸)
│  │  │  ├─ dashboard/          # 오늘
│  │  │  ├─ logs/               # 일지 날짜별·전체·작성·상세·수정
│  │  │  ├─ calendar/           # 일정
│  │  │  ├─ tnr/                # TNR 목록·등록·상세·수정
│  │  │  ├─ traps/              # 포획틀 목록·상세
│  │  │  ├─ stats/              # 통계·내보내기
│  │  │  ├─ settings/           # 설정 (직원·병원·규칙·감사 로그)
│  │  │  └─ search/             # 통합 검색
│  │  ├─ api/export/            # CSV 내보내기 (GET)
│  │  ├─ api/cron/daily/        # 아침 요약 (Vercel Cron → 메일/JSON)
│  │  ├─ login/ forgot-password/ reset-password/ setup/ offline/
│  │  ├─ auth/callback/         # 비밀번호 재설정 링크 처리
│  │  ├─ manifest.ts            # PWA 매니페스트
│  │  └─ globals.css            # 공통 컴포넌트 클래스·인쇄 스타일
│  ├─ components/               # UI 컴포넌트 (AppShell, 캘린더, 시트, 폼 등)
│  ├─ lib/
│  │  ├─ actions/               # 서버 액션 (logs, events, tnr, traps, settings, auth)
│  │  ├─ supabase/              # 서버 클라이언트 / service-role 관리자 클라이언트
│  │  ├─ types.ts constants.ts format.ts queries.ts csv.ts auth.ts
│  ├─ middleware.ts             # 세션 갱신·비로그인 리다이렉트
├─ supabase/
│  ├─ schema.sql                # 테이블·RLS·트리거·RPC (필수)
│  └─ seed.sql                  # 예시 병원 2곳·포획틀 6대 (선택)
├─ public/                      # 서비스 워커·PWA 아이콘
├─ scripts/make-icons.mjs       # 아이콘 재생성 스크립트
├─ .github/workflows/keepalive.yml  # Supabase 일시정지 예방 (선택)
├─ vercel.json                  # Cron 설정 (매일 UTC 23:00 = KST 08:00)
└─ .env.example
```

---

## 3. 준비물

- [Node.js](https://nodejs.org) 20 이상 (LTS 권장)
- 무료 [Supabase](https://supabase.com) 계정
- (배포 시) [GitHub](https://github.com) + [Vercel](https://vercel.com) 무료 계정
- (선택) [Resend](https://resend.com) 계정 — 아침 요약 메일 발송용

> **Windows PowerShell 팁**: 이 PC에서는 `npm` 대신 `npm.cmd` 로 실행하세요. (실행 정책 때문에 `npm.ps1` 이 차단됨)
> 예: `npm.cmd install`, `npm.cmd run dev`

---

## 4. 설치 순서 (약 15분)

### 4-1. Supabase 프로젝트 만들기

1. supabase.com 에서 **New project** 를 만듭니다.
2. Region 은 **Vercel 함수 리전과 가까운 곳**을 고릅니다. 이 저장소의 `vercel.json` 은 Vercel 함수를 **Mumbai (`bom1`, AWS ap-south-1)** 에 배치하도록 설정되어 있습니다.
   - 현재 운영 중인 프로젝트도 Mumbai 리전입니다. Supabase 를 다른 리전에 만들었다면 `vercel.json` 의 `"regions"` 를 맞춰 바꾸세요. (Seoul `icn1`, Tokyo `hnd1`, Singapore `sin1`, Frankfurt `fra1`, N. Virginia `iad1`)
3. 데이터베이스 비밀번호는 안전한 곳에 따로 보관하세요.

### 4-2. 데이터베이스 스키마 실행

1. Supabase 대시보드 왼쪽 **SQL Editor → New query** 를 엽니다.
2. 이 프로젝트의 `supabase/schema.sql` **전체 내용**을 붙여넣고 **Run** 합니다.
   - 테이블, RLS 정책, 트리거, 상태 전환 RPC 함수, 감사 로그가 한 번에 만들어집니다.
3. (선택) `supabase/seed.sql` 도 실행하면 예시 병원 2곳과 포획틀 `T-01` ~ `T-06` 이 등록됩니다.
   - 실제 사용 전에는 설정 화면에서 예시 병원·포획틀을 수정하거나 삭제하세요.

### 4-3. 로그인 계정 2개 만들기 (초대 전용)

1. **Authentication → Sign In / Providers** 에서 **Allow new users to sign up** 을 **끕니다.** (공개 회원가입 차단)
2. **Authentication → Users → Add user → Create new user** 로 직원 계정을 만듭니다.
   - 이메일·비밀번호를 입력하고 **Auto Confirm User** 를 체크하세요. (메일 인증 없이 바로 로그인)
   - **처음 만든 계정은 자동으로 관리자**가 됩니다. 두 번째 계정부터는 직원(staff)으로 생성됩니다.
   - 이름은 첫 로그인 후 **설정 → 내 계정**에서 바꿀 수 있습니다. (또는 Add user 의 User Metadata 에 `{"name": "김강화"}` 지정)
3. (선택) **Authentication → URL Configuration**
   - **Site URL**: 배포 후의 주소 (예: `https://tnr-desk.vercel.app`)
   - **Redirect URLs**: `https://내주소/auth/callback` 과 로컬 테스트용 `http://localhost:3000/auth/callback` 추가
   - 비밀번호 찾기 메일의 복귀 주소에 사용됩니다.

> `SUPABASE_SERVICE_ROLE_KEY` 를 설정하면 앱의 **설정 → 직원 관리 → 직원 계정 추가** 에서도 계정을 만들 수 있습니다. 설정하지 않아도 위처럼 Supabase 대시보드에서 만든 계정이 목록에 자동으로 나타납니다.

### 4-4. 환경변수 설정

`.env.example` 을 복사해 프로젝트 폴더에 `.env.local` 파일을 만들고 값을 채웁니다.

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_xxxxxxxxxxxxxxxxxxxxxxxx
SUPABASE_SERVICE_ROLE_KEY=
RESEND_API_KEY=
MAIL_FROM=TNR 일지 <onboarding@resend.dev>
CRON_SECRET=
NEXT_PUBLIC_SITE_URL=
```

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (필수): Supabase **Project Settings → API** 에서 복사
- 나머지는 모두 **선택**입니다.

### 4-5. 실행

```powershell
cd "C:\Users\Win11\Documents\기본 프로젝트\tnr-app"
npm.cmd install
npm.cmd run dev
```

브라우저에서 http://localhost:3000 을 엽니다.

- 환경변수가 비어 있으면 자동으로 **`/setup`** 안내 페이지가 보입니다.
- 값이 올바르면 `/login` → 로그인 후 `/dashboard` 로 이동합니다.
- 스마트폰에서는 PC와 같은 네트워크의 `http://<PC의 IP>:3000` 으로 접속하거나, 아래처럼 Vercel에 배포해 HTTPS 주소로 접속하세요. (PWA 설치·클립보드는 HTTPS에서 가장 잘 동작합니다)

---

## 5. 무료 배포 (GitHub + Vercel)

### 5-1. GitHub 에 올리기

이 폴더는 아직 git 저장소가 아닙니다. GitHub 에서 빈 저장소를 만든 뒤 `tnr-app` 폴더에서:

```powershell
git init
git add .
git commit -m "TNR 일지 웹앱 첫 배포"
git branch -M main
git remote add origin https://github.com/<계정>/<저장소>.git
git push -u origin main
```

> `.env.local` 은 `.gitignore` 에 포함되어 있어 올라가지 않습니다. 비밀 키를 저장소에 커밋하지 마세요.

### 5-2. Vercel 에 배포

1. vercel.com → **Add New → Project** → GitHub 저장소 선택
2. Framework Preset: **Next.js** (자동 감지), Root Directory: `tnr-app` (저장소 최상위가 `tnr-app` 이면 그대로 둠)
3. **Environment Variables** 에 4-4의 값 입력 (최소한 `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
4. **Deploy** → `https://<프로젝트>.vercel.app` 주소가 발급됩니다.
5. Supabase **Authentication → URL Configuration** 의 Site URL / Redirect URLs 를 배포 주소로 바꿉니다.

### 5-3. 아침 요약 (선택)

- `vercel.json` 에 매일 **UTC 23:00 (= KST 08:00)** `/api/cron/daily` 를 호출하는 Cron 이 정의되어 있습니다. Vercel Hobby 플랜은 하루 1회 Cron 을 무료로 제공합니다.
- Vercel 환경변수에 `CRON_SECRET` (임의의 긴 문자열)을 넣으면 Vercel Cron 이 자동으로 `Authorization: Bearer <CRON_SECRET>` 헤더를 붙여 호출합니다. 이 값이 없으면 요약 API 는 503 을 반환합니다.
- 요약을 만들려면 `SUPABASE_SERVICE_ROLE_KEY` 가 필요하고(로그인 세션 없이 동작), **이메일 발송**까지 하려면 `RESEND_API_KEY` 와 `MAIL_FROM` 을 추가합니다.
  - Resend 무료 발신 주소 `onboarding@resend.dev` 는 **Resend 가입 이메일로만** 발송됩니다. 직원 이메일로 보내려면 Resend 에서 도메인을 인증하고 `MAIL_FROM` 을 `TNR 일지 <noreply@내도메인>` 처럼 바꾸세요.
  - 메일을 설정하지 않아도 요약 API 는 JSON 요약을 반환하며, 앱 안 알림(벨 배지·대시보드 빨간 항목)은 항상 동작합니다.
- 수동 테스트:

```powershell
curl.exe -H "Authorization: Bearer <CRON_SECRET>" https://<프로젝트>.vercel.app/api/cron/daily
```

### 5-4. Supabase 무료 플랜 일시정지 예방

Supabase 무료 플랜은 **7일간 활동이 없으면 프로젝트를 일시정지**합니다.

- 위 아침 요약 Cron(매일 DB 조회)이 설정되어 있으면 대부분의 경우 자동으로 예방됩니다.
- 추가 안전장치로 `.github/workflows/keepalive.yml` 이 포함되어 있습니다. GitHub 저장소 → **Settings → Secrets and variables → Actions** 에
  `SUPABASE_URL`, `SUPABASE_ANON_KEY` 두 개의 저장소 시크릿을 등록하면 매일 오전 9시 20분(KST)에 가벼운 핑을 보냅니다.
  (GitHub Actions 의 예약 작업은 저장소에 60일간 커밋이 없으면 자동 비활성화될 수 있습니다)
- 일시정지된 경우 Supabase 대시보드에서 **Restore project** 를 누르면 됩니다.

### 5-5. 성능 설정 (이미 적용됨)

- **함수 리전 = DB 리전**: `vercel.json` 의 `"regions": ["bom1"]` 로 Vercel 함수를 Supabase DB 와 같은 Mumbai 에서 실행합니다. 기본값(미국 `iad1`)이면 DB 쿼리마다 대륙을 왕복해 체감 속도가 크게 느려집니다.
  - 배포 후 `curl.exe -I https://<주소>/login` 의 `x-vercel-id` 가 `icn1::bom1::...` 처럼 함수 리전이 `bom1` 인지 확인할 수 있습니다. (대시보드 **Settings → Functions → Function Regions** 에서도 확인)
  - Supabase 프로젝트를 다른 리전으로 옮기면 `vercel.json` 의 리전 코드도 함께 바꿔야 합니다.
- **인증 왕복 제거**: 미들웨어·서버 컴포넌트는 `auth.getUser()` 대신 `auth.getClaims()` 로 JWT 를 JWKS 로컬 검증합니다. (비대칭 서명 키를 쓰는 Supabase 프로젝트에서 Auth 서버 왕복이 사라짐)
- **요청 단위 중복 제거**: `getAuthState`·`getProfileById`·`getSession`·`fetchSettings` 를 React `cache()` 로 감싸 레이아웃과 페이지가 같은 데이터를 두 번 조회하지 않습니다.
- **병렬 조회**: 레이아웃·대시보드·일지·TNR·검색·설정 페이지의 독립 쿼리를 `Promise.all` 로 묶었습니다.
- **체감 속도**: `src/app/(app)/loading.tsx` 스켈레톤으로 페이지 이동 시 즉시 반응하고, `next.config.ts` 의 `staleTimes`(dynamic 30초)로 최근 페이지 재방문을 캐시합니다. 서버 액션에서 `revalidatePath` 를 호출하면 캐시가 무효화됩니다.
- Vercel Hobby 는 일정 시간 요청이 없으면 함수가 잠들어 첫 요청이 0.5~1초 정도 느릴 수 있습니다. (무료 플랜의 콜드 스타트로, 두 번째 요청부터는 빨라집니다)

---

## 6. 환경변수 목록

| 변수 | 필수 | 설명 |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | ✅ | Supabase 프로젝트 URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ✅ | Supabase anon / publishable 키 (브라우저에 노출되어도 안전) |
| `SUPABASE_SERVICE_ROLE_KEY` | – | service_role 키. 서버에서만 사용. 아침 요약 Cron, 앱 내 직원 계정 추가에 필요. **절대 공개하지 마세요.** |
| `CRON_SECRET` | – | 아침 요약 API 보호용 임의 문자열. Vercel Cron 사용 시 필수 |
| `RESEND_API_KEY` | – | Resend API 키 (아침 요약 메일 발송) |
| `MAIL_FROM` | – | 발신 주소 (예: `TNR 일지 <onboarding@resend.dev>`) |
| `NEXT_PUBLIC_SITE_URL` | – | 비밀번호 재설정 메일의 복귀 주소 고정 (예: `https://내주소.vercel.app`) |

---

## 7. 사용 흐름 한눈에 보기

1. **일지 작성** — 하단 `+ 기록`(PC: 사이드바 `빠른 기록`) → 채널·수신/발신·연락처·분류·내용 입력. 후속 일정을 켜면 `후속 연락` 일정이 캘린더에 생기고, 원하면 TNR 건을 연결합니다.
2. **후속 연락 처리** — 대시보드/캘린더에서 `완료` 를 누르면 원래 일지가 `완료` 로 바뀌고, 이어서 새 통화 일지를 쓰도록 안내합니다.
3. **TNR 건 등록** — `TNR 관리 → 새 TNR 건`. 현장명·주소·설치 예정일시를 넣으면 `포획틀 설치` 일정이 자동으로 잡힙니다. 일지 상세의 `TNR 건 만들기` 로 들어오면 연락처·내용이 자동으로 채워집니다.
4. **5단계 진행** — TNR 건 상세의 큰 버튼으로 `설치 완료 → 포획 확인·수거 → 병원 이송 완료 → 수술 완료 → 방사 완료` 를 기록합니다. 각 단계마다 다음 일정(첫 점검, 미포획 철수 기한, 병원 이송, 수술·인수, 방사 예정, 포획틀 회수·세척)이 자동 생성되고, 더 이상 필요 없는 일정은 자동 취소됩니다.
   - `점검만 완료`: 다음 점검 일정을 다시 잡습니다. / `미포획 철수`: 미포획 종결 + 포획틀 세척 중
   - `예외 종결`: 사유를 반드시 입력하며 취소·미포획 종결로 닫습니다.
5. **포획틀** — `설치 완료` 시 **사용 가능**한 포획틀만 고를 수 있고, 한 포획틀은 동시에 한 건에만 배정됩니다(DB 부분 유니크 인덱스 + 트랜잭션 RPC). 회수 후 `세척·소독 완료` 를 누르면 다시 사용 가능 상태가 됩니다.
6. **통계·CSV** — `통계·내보내기` 에서 월 선택, CSV 다운로드(Excel 호환 UTF-8 BOM).

**자동 일정 규칙** — 기본값은 첫 점검 4시간 후, 미포획 철수 3일 후, 방사 대기 1일 후이며 **설정 → 기본 규칙**에서 바꿀 수 있습니다. 바꾼 값은 이후 새로 잡히는 자동 일정부터 적용됩니다.

---

## 8. 보안·데이터 규칙

- **초대 전용**: 공개 회원가입을 끄고, 관리자가 만든 계정만 로그인할 수 있습니다. 첫 계정은 자동 관리자, 이후 계정은 직원이며 관리자가 설정에서 권한을 바꿉니다.
- **RLS**: 모든 테이블에 행 수준 보안이 켜져 있고, 활성 계정만 접근할 수 있습니다. 감사 로그는 관리자만 조회합니다.
- **상태 전환·포획틀 배정**: `security definer` RPC 함수가 트랜잭션으로 처리하며, 화면을 거치지 않고 API를 직접 호출해도 규칙을 우회할 수 없습니다.
- **본인 보호**: 자기 자신의 권한·활성 상태는 바꿀 수 없습니다(DB 트리거). 따라서 관리자가 작업하는 한 활성 관리자가 항상 한 명 이상 남습니다.
- **개인정보**: 연락처는 숫자만 별도 저장(`phone_digits`)하고 목록·검색 화면에서는 가운데를 가려 표시합니다. 전체 번호는 상세 화면과 CSV(내부 정리용)에만 나옵니다.
- **소프트 삭제**: 일지·TNR 건·포획틀·병원은 삭제 표시만 하고 데이터는 남깁니다.
- **KST**: 저장은 UTC, 표시·입력·집계는 모두 KST(UTC+9) 기준입니다.
- **기한 지남**: `상태 = '예정'` 이면서 시작 시각이 지난 일정을 자동 계산합니다.
- **CSV 인젝션 방지**: `=`, `+`, `-`, `@` 로 시작하는 셀 값은 자동으로 이스케이프됩니다.
- **감사 로그**: 일지·TNR 건·포획틀·병원의 등록/수정/삭제와 주요 RPC 동작이 기록됩니다.

> **백업**: 무료 플랜에는 자동 백업이 포함되지 않습니다. 월 1회 정도 `통계·내보내기` 또는 `설정` 에서 CSV 를 내려받아 보관하고, 필요하면 Supabase 대시보드의 백업/`pg_dump`(Supabase CLI)를 사용하세요.

---

## 9. 개발용 명령

| 명령 | 설명 |
|---|---|
| `npm.cmd run dev` | 개발 서버 (http://localhost:3000) |
| `npm.cmd run build` | 프로덕션 빌드 |
| `npm.cmd run start` | 프로덕션 빌드 실행 |
| `npm.cmd run typecheck` | TypeScript 검사 (`tsc --noEmit`) |
| `npm.cmd run icons` | PWA 아이콘 재생성 (`public/icons/*`, `src/app/icon.png`, `apple-icon.png`) |

### 데이터베이스 검증

`supabase/schema.sql` 의 RPC·트리거·제약은 별도의 로컬 WASM Postgres(PGlite) 하네스로 검증했습니다. (포획틀 중복 배정 차단, 5단계 전환과 자동 일정 생성, 예외 종결, 감사 로그 등 57개 시나리오 통과)

### 문제 해결

| 증상 | 확인할 것 |
|---|---|
| `/setup` 페이지가 계속 보임 | `.env.local`(로컬) 또는 Vercel 환경변수에 `NEXT_PUBLIC_SUPABASE_*` 2개가 있는지, 서버를 재시작했는지 확인 |
| 로그인 후 "사용할 수 없는 계정" | `profiles.active = false` 입니다. 관리자 계정으로 설정 → 직원 관리에서 다시 활성화하세요. |
| 비밀번호 재설정 메일이 안 옴 | Supabase 무료 기본 메일은 시간당 발송 수 제한이 있습니다. 잠시 후 다시 시도하거나, Supabase **Authentication → Users** 에서 사용자 메뉴의 비밀번호 변경/재설정을 이용하세요. 배포 후에는 Supabase URL Configuration 의 Redirect URLs 에 `https://내주소/auth/callback` 이 있는지 확인하세요. |
| 아침 요약이 401/503 | `CRON_SECRET`(401), `SUPABASE_SERVICE_ROLE_KEY`(503) 설정 여부 확인. Vercel Cron 은 `CRON_SECRET` 이 있으면 자동으로 Bearer 헤더를 붙입니다. |
| 아침 요약 메일이 안 옴 | 응답 JSON 의 `email.skipped` / `email.error` 확인. `onboarding@resend.dev` 는 Resend 가입 이메일로만 발송됩니다. |
| 앱에서 직원 계정 추가 버튼이 안 보임 | `SUPABASE_SERVICE_ROLE_KEY` 미설정 시 Supabase 대시보드에서 계정을 추가하세요. |
| Windows 에서 `npm` 실행 오류 | `npm.cmd` 로 실행하세요. |

---

## 10. 알려진 한계

- 이 프로젝트는 **실제 Supabase 프로젝트에 연결한 상태의 라이브 E2E 테스트를 거치지 않았습니다.** 스키마·RPC 는 PGlite(WASM Postgres)로 검증했고, 앱은 타입 검사·프로덕션 빌드·`/setup`·`/login` 화면 미리보기까지 확인했습니다. 배포 후 첫 로그인에서 일지 1건 → TNR 1건(설치→방사) → 포획틀 세척 완료 흐름을 한 번 따라가며 확인해 주세요.
- 캘린더는 외부 라이브러리 없이 직접 만든 월간/주간/목록/오늘 보기이며, 드래그 이동·반복 일정은 지원하지 않습니다.
- 포획틀 라벨은 QR 없는 텍스트 라벨 인쇄만 지원합니다.
- 이메일 발송은 아침 요약 1종류뿐이며, 개별 알림 메일은 보내지 않습니다.
- 오프라인 상태에서는 앱이 열리지 않고 안내 페이지(`/offline`)만 표시됩니다. 온라인 입력을 전제로 합니다.
