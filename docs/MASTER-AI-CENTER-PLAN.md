# MASTER AI CENTER — 구현 계획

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
현재 대시보드 채팅은 선택한 단일 공급자 또는 auto fallback을 호출한다. 아직 에이전트들이 독립적으로 협업하거나 여러 모델에 동시에 작업을 분배하는 완전한 멀티에이전트 런타임은 구현되지 않았다. 대화 문맥은 브라우저 세션 메모리에만 유지된다.
