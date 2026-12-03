# 양 한마리 — Work / Codex 인수인계 패키지 v1.0

기준일: 2026-12-03. 스터디 발표용 기획서가 아닌 실제 구현용 자료. 본 패키지는 개발 완료 소스가 아니라 확정 명세, 디자인 원본 시안, 기술 검증용 HTML의 묶음이다.

## 작업 시작 순서
1. AGENTS.md와 docs 전체를 검토한다.
2. references/INDEX.md에 따라 승인된 원본 이미지의 적용 범위를 확인한다.
3. prototypes/sheep_motion_prototype_v2.html을 열어 기존 모션과 파티클을 확인한다. 아트 품질, 고개 자세, 모션 연결을 개선해야 한다.
4. docs/04-implementation.md의 단계 1부터 실제 개발한다. 초기 개발 환경과 리소스 검증 결과를 공유한 뒤 다음 단계로 진행한다.

## 문서
- AGENTS.md: AI 작업 필수 규칙
- docs/01-functions.md: 최신 기능 및 정책
- docs/02-design.md: 디자인 및 인터랙션 기준
- docs/03-architecture.md: 기술 설계 및 데이터 구조
- docs/04-implementation.md: 작업 순서, 검수 기준, 미확정 항목
- docs/05-decisions.md: 최신 변경 이력과 우선순위
- references/: 승인 시안 원본 및 적용 범위
- prototypes/: 기존 동작 검증 HTML 두 버전, 테스트 캐릭터 이미지(최종 리소스 아님)

## Work / Codex 시작 프롬프트

이 패키지는 AI ONLY 스터디 프로젝트 「양 한마리」의 최신 인수인계 자료다. AGENTS.md와 docs 전체, references/INDEX.md, 승인 시안 이미지, prototypes의 HTML을 먼저 검토해. 이미지에 들어간 기능과 문서 내용이 충돌할 경우 최신 문서를 우선해. 사용자는 디자인과 코드를 직접 작성하지 않으며, 모든 리소스 제작과 구현 및 수정은 AI가 수행한다. 기존 아트워크의 귀여움과 포근함을 유지하고 기본 양의 얼굴을 자연스럽게 낮추며 실제 걷기·호흡·자세 전환 모션을 개선해. 우선 React/TypeScript/Vite/PixiJS 기반의 프로젝트 구조를 준비하고, 그래픽 리소스 검증용 실제 작동 화면을 제작하여 모바일과 PC에서 테스트해. 명세 범위를 임의로 확장하지 말고, 다음 단계는 검증 결과를 기준으로 진행해. 최종 목표는 서버 없이 구동되는 정적 웹사이트 완성이다.
