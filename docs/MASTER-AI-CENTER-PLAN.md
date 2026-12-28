# MASTER AI CENTER — Preview 및 무료 AI 연결

## 무료 콘텐츠 스튜디오 (신규)
- Dashboard: `/ai-center.html` → 무료 AI 콘텐츠 스튜디오
- API: `/api/ai/free-content` (Pages Function, 기존 관리자 세션 필요)
- Gemini (`gemini-3.5-flash-lite`)가 초안을 만들고 Groq (`openai/gpt-oss-120b`)가 입력 자료에 비추어 검토 및 수정한다.
- 먼저 연결된 공급자를 호출한다. 첫 공급자가 실패하면 다른 무료 공급자로 대체한다. 검토가 실패하면 초안만 명확하게 표시한다.
- 최대 2회 호출, 각 요청 25초 제한, 출력 최대 1,800 토큰, 주제 500자/공개 자료 5,000자 제한. 유료 공급자 자동 전환 없음.
- 일주일 기획, 릴스/쇼츠 대본, 5장 카드뉴스, 네이버 블로그, 통합 초안 형식. 결과 저장은 TXT 다운로드 방식.
- 실제 웹 검색, SNS 계정 분석, 이미지/영상/음성 생성 또는 업로드는 구현하지 않았다. 공개 자료를 직접 입력하며 결과는 검토용 초안이다.
- Ootto의 공개 [콘텐츠 스킬](https://github.com/Ootto-AI/claude-content-skills)과 영상에서 아이디어를 참고했지만, 유료 Ootto MCP나 외부 설치 스크립트는 호출하지 않는다.

## 무료 계정 연결 (Cloudflare Preview만)
1. [Google AI Studio API 키](https://aistudio.google.com/api-keys)에서 Free tier 이용 가능 여부를 확인하고 결제 계정이 연결되지 않은 프로젝트의 키를 준비한다.
2. [Groq API 키](https://console.groq.com/keys)에서 Free plan 및 `openai/gpt-oss-120b` 모델 이용 가능 여부를 확인한 다음 키를 준비한다. Developer/유료 계정과 혼용하지 않는다.
3. Cloudflare Pages 프로젝트 `wolhwa-site` → Settings → Variables and Secrets → **Preview**에 `FREE_GEMINI_API_KEY`와 `FREE_GROQ_API_KEY`를 Secret으로 추가한다. 기존 관리자 `SESSION_SECRET` 역시 Preview에 설정되어 있어야 한다. 키는 GitHub나 브라우저 HTML/채팅에 절대 쓰지 않는다.
4. 두 계정이 무료임을 확인한 시점에만 Preview 변수 `FREE_AI_CONFIRMED=true`를 설정한다. 기본값은 비활성이다. 이 플래그는 관리자의 확인 기록이며 공급자 계정의 실시간 요금제를 검사하지 못한다. 무료 계정을 유료로 바꾸면 먼저 플래그를 해제한다.
5. Preview 배포에서 관리자 로그인 → 무료 스튜디오 접속 → 공개 QR 도구 관련 1회 실행. 각 단계와 반환된 토큰 수(응답의 steps)를 확인한다. 브랜치 실제 배포와 키 인증은 별도 확인 필요.
6. 일반 AI 채팅은 `ALLOW_PAID_AI=true`가 없으면 차단한다. 이 변수는 설정하지 않는다. 기존 OpenAI/Claude/Google 키는 무료 콘텐츠 스튜디오에서 사용하지 않는다.
7. 무료 한도 및 사용량은 각 공급자 계정에서 확인한다: [Gemini 가격](https://ai.google.dev/gemini-api/docs/pricing), [Groq 요청 한도](https://console.groq.com/docs/rate-limits). Google 무료 tier 입력은 제품 개선에 쓰일 수 있으므로 공개 정보만 사용한다.

## 테스트
`node --experimental-default-type=module --test tests/free-content.test.mjs` (Node 22+).
외부 API를 모의 응답으로 대체하여 인증/설정 차단, 공급자 간 결과 전달, 무료 한도 대체, 검토 실패, 두 공급자 모두 실패 시 중단을 확인한다. 실제 요금제, 인증 및 배포 검증은 Preview에서만 진행한다.

---

## 기존 일반 AI 채팅 설계 (무료 모드와 별도)

## 현재 구현
- 기존 서비스: Cloudflare Pages 정적 사이트 + D1
- 개발 브랜치: `feature/master-ai-center`
- 대시보드: `/ai-center.html`
- API: `/api/ai/chat` (Pages Function)
- 공급자 어댑터: OpenAI, Anthropic Claude, Google Gemini
- 공급자 자동 전환: auto 모드에서 앞선 공급자가 실패하면 다음으로 시도
- 사용량 기록: 공급자별 입력/출력/총 토큰과 요청 수를 D1 `ai_usage`에 기록
- API 접근: 기존 관리자 세션 인증(`SESSION_SECRET`) 필요

## API 키 설정
키를 HTML/JavaScript 또는 GitHub 파일에 절대 입력하지 않는다. Cloudflare Pages 프로젝트의 Settings → Variables and Secrets → Production/Preview에 아래 Secrets를 등록한다.

- `OPENAI_API_KEY`
- `ANTHROPIC_API_KEY`
- `GOOGLE_API_KEY`

선택적으로 모델 기본값을 조정할 수 있도록 이후 `OPENAI_MODEL`, `ANTHROPIC_MODEL`, `GOOGLE_MODEL` 환경변수 지원을 추가할 수 있다. 현재 모델 ID는 API 코드 기본값 또는 대시보드의 단일 공급자 선택 시 입력값을 사용한다.

로컬 개발에서는 Wrangler secret 또는 로컬 전용 `.dev.vars`를 사용하고, `.dev.vars`는 절대로 커밋하지 않는다.

## 토큰/요금에 대한 중요한 원칙
- OpenAI, Anthropic, Google의 API 키와 크레딧/요금제는 서로 별개다.
- 한 공급자의 남은 토큰이나 선불 크레딧을 다른 공급자로 이전하거나 합산해 결제할 수는 없다.
- 이 시스템의 자동 전환은 첫 공급자에서 오류, 속도 제한(429), 사용량 한도 등으로 응답을 받지 못하면 다음으로 요청을 보내는 기능이다.
- 각 공급자의 실제 사용량은 해당 공급자 계정에서 별도 확인해야 한다. 대시보드는 API가 반환한 토큰 수를 합산해 참고용으로 보여준다. 공급자별 과금 단위와 캐시/추론 과금은 다를 수 있어 토큰 수만으로 비용을 확정하지 않는다.

## 보안 및 운영
- API 키는 서버 측 Secrets에만 저장한다.
- API는 관리자 세션으로 보호한다.
- 외부 게시, 구매, 삭제, 계정 변경, 프로덕션 배포 등 부작용이 있는 작업은 별도 승인 단계를 둔다.
- 공급자 호출량 제한, 작업별 예산, 타임아웃, 재시도 정책을 운영 전 추가한다.
- 사용량 로그에는 메시지 본문이나 API 키를 저장하지 않는다.

## 다음 개발 단계
1. 공급자 키 등록 후 Preview 환경에서 연결 테스트
2. 모델별 가격표/비용 추정 및 월별 예산 한도
3. 오케스트레이터가 작업을 전문 에이전트로 분배하는 LangGraph/상태 머신
4. 작업별 실행 로그, 재시도/중단/승인 UI
5. 실환경 테스트 후 Production 배포

## 현재 제한
기존 일반 채팅은 선택한 단일 공급자 또는 auto fallback을 호출하며, 유료 사용 가능성이 있어 기본 차단된다. 신규 무료 콘텐츠 스튜디오는 2단계 협업을 구현하지만 완전한 자율 에이전트 런타임은 아니다. 대화 문맥은 브라우저 세션 메모리에만 유지된다.
