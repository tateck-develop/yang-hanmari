# 03. 기술 설계

## 스택 및 원칙
Vite + React + TypeScript + PixiJS v8, CSS custom properties. HTML UI와 2D 렌더러 분리. 최신 모바일/PC 브라우저 대상, 정적 호스팅. 외부 서비스/백엔드 없음. 의존성 설치 시 호환 버전 확인, lockfile 포함. 이 문서는 설계이며 실제 프로젝트 초기화나 성능 검증은 아직 하지 않았다.

## 제안 디렉터리 (구현 환경에서 생성)
```text
src/
  app/                 # 앱 초기화, 전역 상태 및 화면 전환
  core/                # 순수 TS 로직
    time/              # 수면 구간, 시계, 타이머
    session/           # 밤 상태 머신, 엔딩, 재개
    sheep/             # 생성, 외형, 행동, 집계
    memo/              # 메모-별 연결
    records/           # 기록 upsert, 만남 이력
  scene/               # PixiJS, React 상태와 독립적인 렌더링
    layers/            # 배경, 구름, 별, 전경
    camera/            # 월드 좌표, 패럴랙스, 입력 처리
    characters/        # 스프라이트, 애니메이션, 상태
    effects/           # 파티클, 물결, 빛, 엔딩
  ui/
    night/             # 고정 메뉴, 메시지
    dialogs/           # 메모, 이름, 무응답, 확인
    album/             # 목록, 상세, 친구
    settings/          # 네 카테고리
    common/            # 버튼, 폼, 모달, 접근성
  storage/             # LocalStorage, IndexedDB, migration, backup
  audio/               # 고정 음원, 볼륨, 페이드
  export/              # 장면 이미지 및 기록 PNG
  styles/              # tokens, base, responsive
  assets/              # 실제 검증된 리소스
    sheep/ background/ icons/ brand/ audio/
  tests/               # 단위/통합 테스트
public/
```
위는 권장 구조이지 현재 존재하는 소스가 아니다. 개발 중 기능에 따라 조정 가능하나 책임 분리는 유지. 디자인 참고 이미지는 실제 앱 번들에서 제외.

## 렌더링
AI 생성 투명 이미지와 스프라이트/레이어 혼합 우선 검증. SVG는 최종 아트 품질을 충족할 경우에만 캐릭터에 사용. 몸통, 귀, 얼굴, 다리, 눈 등의 레이어 및 행동별 프레임을 정렬된 기준점으로 제작. Texture atlas 공유, 화면 외 culling, 행동 업데이트 저주기/공간 분할. React는 프레임별 좌표를 재렌더링하지 않고 엔진에 위임. 월드 좌표와 카메라 좌표 구분, 메모 별은 고정 위치. 포인터 이벤트로 드래그·탭·길게 누르기 구분, pointercancel 및 이동 임계값 처리. 다중 터치와 리사이즈에서도 오작동 방지. Canvas 개체는 HTML 대체 조작 경로 제공. 기기 DPR/메모리/발열 고려. PixiJS 초기화 실패 시 오류 및 안전한 대체 표시 검토.

## 시간과 상태
- DAY → NIGHT_INIT → NIGHT_ACTIVE → NIGHT_IDLE_CHECK → NIGHT_ENDING → NIGHT_COMPLETE. 무응답 종료는 재개 가능한 잠정 종료(예: NIGHT_SUSPENDED)로 구분. 밤 종료 시각 이후 최종 종료. 상태 전이 중 중복 트리거 금지.
- 시간대는 기기 로컬 시각 기준. 자정 넘는 구간의 sessionKey는 시작 날짜, 시작/종료 epoch 보관. 같은 밤 하나의 ID. 날짜/시간 변경, DST, 동일 시작/종료, 수면 시간 설정 중 변경 정책 검증. 수면 구간은 시작 포함·종료 제외.
- 타이머는 Date.now 기반 시각으로 검증, animation delta는 monotonic clock. 활성 구간의 생성 시점만 적용하고 닫힘/백그라운드 시간에 소급 생성하지 않음. 페이지 복귀 시 현재 구간 및 만료 상태 재검증. 무응답 타이머는 실제 유효 활동(탭/드래그/키보드/입력) 기준, 애니메이션을 활동으로 간주하지 않음.
- 엔딩 요청은 idempotent. 밤 종료 경계와 무응답이 동시에 도달하면 우선 처리 정책을 정하고 단일 기록만 생성. 탭 여러 개에서 중복 생성/쓰기 충돌 방지(예: 리더 탭, BroadcastChannel 등 구현 검토).

## 데이터 모델 (권장 스키마)
LocalStorage `sheep.settings.v1`: schemaVersion, sleepStart, sleepEnd, spawnIntervalMinutes, idleEnabled, idleMinutes, musicEnabled, volume, motionMode, shootingStarsEnabled. 설정 기본값/유효성 검증, 잘못된 값 안전 복구.

IndexedDB `SheepDiaryDB`, version 1부터 migration 관리:
- `nights` (sessionId PK, nightDate unique/session key): nightDate, windowStartAt/windowEndAt, firstOpenedAt, endedAt, endingType, status, counts, sceneSnapshot, assetVersion, memoIds, encounterIds. snapshot에는 배경 상태, 별 좌표, 양의 외형/위치/자세, 카메라 등 실제 풍경을 재현할 정보 저장. 무응답 후 재개 시 같은 record 갱신.
- `sheep` (sheepId PK): 이름이 붙은 지속 개체 중심. name, appearanceSeed, appearance 조합, assetVersion, personality, firstMetAt, lastMetAt, visitCount. 단순 런타임 개체/해당 밤 상태와 분리.
- `encounters` (encounterId PK, sessionId/sheepId 인덱스): sessionId, sheepId, 등장 시간, 해당 밤 외형/이름 스냅샷, countedAt, 마지막 위치/행동. 이름 변경 시 과거 스냅샷 정책 별도 정의. 같은 개체가 다른 밤에 다시 나타나도 이전 밤 이력 유지.
- `memos` (memoId PK, sessionId 인덱스): sessionId, text, createdAt, updatedAt, star{x,y,appearance}. 등록된 메모당 별 1개.
- `activeSession` (sessionId PK): session window, status, spawnedCount, countedCount, active encounters/positions, lastActivityAt, nextSpawnAt 또는 남은 시간, camera, draft, assetVersion. 트랜잭션을 활용해 기록/메모/집계 일관성 유지.

데이터 필드명은 구현 제안이다. ID는 안정적인 고유값 사용. 성격 및 외형 seed뿐 아니라 조합 결과를 저장하여 재등장 시 동일 외형 보장. 기록은 세션 ID 기반 upsert, 날짜 중복 금지. 자동 저장은 이벤트+주기 체크포인트, visibilitychange/pagehide 보조; 종료 이벤트 단독 의존 금지. 오류/할당량 초과 처리. 백업 JSON schemaVersion/생성 시각/설정/기록/개체/메모/만남/활성 상태, import 유효성 검사 및 사용자 확인, 기존 데이터 보존 정책 명시. 사용자 메모는 HTML로 삽입하지 않고 텍스트로 처리. 저장소 영구 보장 없음.

## 음악 / 이미지
고정 오리지널 앰비언트 음원 1종(최종 음원 미제작), HTML Audio 또는 Web Audio. 사용자 제스처 후 재생, 오류 처리, loop 경계 자연스럽게, 볼륨과 fadeout 중첩 관리. 낮 앨범에서 정지. 외부 음원/유튜브 없음.
기록 스냅샷은 실제 데이터 기반 렌더링. 동일 assetVersion으로 재구성 또는 필요한 안정적인 썸네일 저장. PNG 내보내기는 전체 풍경을 보기 좋은 구도로 재구성하되 양/별 배치 유지, 메모/날짜/엔딩 포함. 외부 리소스 CORS/Canvas 오염 회피. 파일명 안전 처리, 모바일 다운로드 검증.
