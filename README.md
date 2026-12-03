# 양 한마리 — Work / Codex 인수인계 패키지 v1.0

기준일: 2026-12-03. 스터디 발표용 기획서가 아닌 실제 구현용 자료. 본 패키지는 개발 완료 소스가 아니라 확정 명세, 디자인 원본 시안, 기술 검증용 HTML의 묶음이다.

## 작업 시작 순서
현재 체크아웃에는 아래 인수인계 패키지와 렌더링 점검용 개발 환경이 함께 있다. 최근 진행 상태는 [작업 진행 상황](docs/06-progress.md)에서 확인한다.

### 로컬 실행

저장소 루트의 `index.html`은 Vite가 `src/main.tsx`를 브라우저용 JavaScript로 변환해 제공하는 진입점이다. 파일을 더블클릭해 `file://`로 열면 이 변환을 거치지 않아 빈 화면이 나타날 수 있다. 아래 명령으로 서버를 실행한 뒤 터미널의 HTTP 주소를 연다.

Node.js 22.12 이상과 npm을 사용한다. 저장소 루트에서 실행한다.

```sh
npm ci
npm run dev
```

터미널에 표시된 로컬 주소를 열면 렌더링 점검 화면에 남색 바탕과 세 가지 색상 견본이 표시된다. 종료할 때는 Ctrl+C를 누른다.

캐릭터 모션 검증은 같은 주소에 `/?motion`을 붙여 연다. 자세 버튼을 바꾸면 현재 자세에서 다음 자세로 전환된다. 양을 길게 누르거나 ‘무작위 재생’을 선택하면 세기 효과가 나타난 뒤 양이 다시 표시된다. [외형 비교](docs/validation/motion/comparison.jpg)와 [모션 영상](docs/validation/motion/motion.mp4)에서 검증 당시 모습을 확인할 수 있다.

밤 들판 검증은 `/?field`에서 연다. 화면을 터치·마우스로 드래그하거나 캔버스에 초점을 두고 방향키로 이동한다. 왼쪽 위 **들판 점검**에서 모션 최소화와 별똥별 미리보기를 조작할 수 있다. 시스템에서 모션 감소를 사용하면 최소화가 우선한다.

- `npm run typecheck`는 앱과 Vite 설정의 TypeScript 타입을 검사한다.
- `npm run build`는 타입 검사 후 정적 파일을 `dist/`에 생성한다. `npm run preview`로 빌드 결과를 열 수 있다.
- `src/main.tsx`는 React 진입점, `src/app/`은 점검 화면, `src/scene/`은 PixiJS 초기화와 자원 해제, `src/styles/`는 CSS 변수와 공통 스타일을 담당한다.
- LocalStorage와 IndexedDB는 브라우저 내장 API를 사용한다. 설정 키와 기록 스키마의 구현은 해당 기능 단계에서 진행한다.

### 인수인계 자료 읽는 순서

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
