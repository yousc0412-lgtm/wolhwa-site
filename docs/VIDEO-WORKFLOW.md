# WOLHWA 영상 제작 워크플로우 · 무료 로컬 모드

Gemini/Groq/Cloudflare 인증 없이 작업할 수 있도록 오프라인 영상 제작 도구를 추가했습니다. Production 배포는 하지 않았습니다.

## 바로 쓰는 도구
- `content-studio.html`: 브라우저에서 직접 열 수 있는 단일 HTML 파일. 주제·핵심 문장 → 장면 편집 → 미리보기 → 무음 WebM, JSON, SRT, TXT 다운로드.
- `tools/render-storyboard.py`: 다운로드한 JSON을 1080×1920 쇼츠 또는 1920×1080 롱폼용 H.264 MP4로 렌더링. Python, Pillow, FFmpeg, 한글 지원 폰트 필요. 개인 자료는 Git에 커밋하지 않습니다.
- 예: `python tools/render-storyboard.py storyboard.json short.mp4 --font /path/to/korean-font.ttf --font-index 0`. Linux Noto CJK 기본값은 별도 인수 없이 동작합니다.
- 이 도구의 영상은 무음이며, 입력한 텍스트로 화면을 구성합니다. 외부 AI 서비스, 계정 로그인, 음원, 업로드를 호출하지 않습니다. 실제 영상 촬영물이나 내레이션을 합성하는 편집 작업은 아래 영상 제작 스킬을 사용할 수 있습니다.

## 작업 컴퓨터에 확보한 공개 스킬 (상위 저장소에서 직접 설치)
| 공급자 | 설치한 스킬 |
|---|---|
| [Melvynx/video-agent-skills](https://github.com/Melvynx/video-agent-skills) | studio-script, youtube-editing, clips |
| [Remotion 공식 Agent Skills](https://github.com/remotion-dev/skills) | remotion-best-practices, remotion-create, remotion-render, remotion-captions |
| [Ootto 콘텐츠 스킬](https://github.com/Ootto-AI/claude-content-skills) | content-repurposer, reel-scripter, viral-hook-writer |

전역 Codex skills 디렉터리는 읽기 전용이라 설치하지 못했고, 작업 폴더에 원본을 내려받아 확인했습니다. 라이선스가 불명확한 원본 스킬은 이 공개 WOLHWA 저장소에 재배포하지 않습니다. 필요 시 해당 공식 저장소의 설치 안내를 따라 작업 폴더에 설치하세요. Remotion 실행 라이선스 조건은 [공식 안내](https://www.remotion.dev/docs/license) 참조. FFmpeg 렌더러는 Remotion 실행이나 유료 서비스 없이 독립 동작합니다.

## 운영 방식
1. 제목·시청자·공개 사실과 원본 소스를 준비합니다. 직접 소유하거나 사용 허락받은 영상만 편집합니다.
2. 후킹/릴스 대본, 롱폼 챕터 구성, 콘텐츠 재가공 스킬로 장면별 대본을 작성합니다.
3. 장면 화면·자막·직접 제공한 영상/음성으로 제작합니다. 외부 음원이나 유료 Treg·ElevenLabs·Ootto는 사용하지 않습니다.
4. 영상 길이와 프레임, 자막, 사실 및 권리를 검토합니다.
5. 사용자 승인 후 필요할 때만 게시를 연결합니다. 이번 버전에는 게시용 계정 연동이 없습니다.

## 비용 및 상태
- 현재 구현은 API 요금 0원; 사용 장치의 기존 컴퓨팅 비용 및 AI 구독 사용 한도는 별개.
- 작업 컴퓨터에서 Node·FFmpeg·Python/Pillow·Chromium 확인. 실제 Remotion 실행 세팅 및 외부 계정은 미완료.
- 무료 AI 협업 서버 기능은 별도 테스트 브랜치에 구현되어 있으며 Gemini/Groq 인증과 Cloudflare Preview 배포는 보류한 상태.
