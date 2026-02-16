# BrowserPliot

확장만 설치하면 바로 쓸 수 있는 브라우저 자동화 도구입니다.

## 프로젝트 한눈에 보기

이 프로젝트는 Chrome MV3 확장 기반의 사이드패널 툴입니다.

- UI 레이어: React 사이드패널에서 버튼 클릭으로 도구를 실행
- 실행 레이어: Service Worker(`background.ts`)가 Chrome API로 실제 작업 수행
- 통신 방식: `chrome.runtime.sendMessage` (`PANEL_GET_STATE`, `PANEL_RUN_TOOL`)

지원 기능:
- `tab.getActive`: 현재 활성 탭 조회
- `tab.navigate`: 현재 활성 탭 URL 이동
- `dom.get`: DOM/텍스트 스냅샷 조회
- `screenshot.capture`: 현재 화면 캡처
- `ui.click` / `ui.type` / `ui.pressEnter`: 셀렉터 기반 UI 자동 조작
- `automation.claude.newChat`: Claude에서 새 채팅 버튼 자동 클릭(실패 시 `/new`로 이동)
- `network.start` / `network.stop` / `network.export` / `network.clear`

## 구조

```text
src/
  App.tsx                         # 패널 화면 조합
  panel/
    components/                   # PanelHeader, ToolSection, ResultSection
    hooks/                        # usePanelController (상태/메시지 처리)
    constants.ts                  # 초기 상태/메시지
    tools.ts                      # 버튼-도구 매핑
    types.ts                      # 패널 타입
    uiClasses.ts                  # 공통 버튼 클래스
  background.ts                   # 도구 실행기(service worker)
  main.tsx                        # React 엔트리
  index.css
scripts/
  bridge-server.mjs               # 로컬 명령 큐 서버
  bridge-send.mjs                 # 터미널에서 명령 전송/결과 대기
packages/
  create-browser-pliot/           # npx 설치형 스킬 부트스트랩 패키지
```

## 설치

1. 의존성 설치 + 빌드

```bash
npm install
npm run build:extension
```

2. Chrome에서 로드

- `chrome://extensions`
- `Developer mode` ON
- `Load unpacked` -> `dist/extension`

3. 확장 아이콘 클릭해서 Side Panel 열기

- 별도 companion/native host 설치 없이 바로 사용 가능

## CLI 온보딩 (Skill 자동 등록)

브라우저 확장을 설치한 사용자에게 CLI 사용법을 자동 주입하려면 아래 명령으로 스킬을 설치합니다.

```bash
npx create-browser-pliot@latest --target both
```

또는:

```bash
npm create browser-pliot@latest -- --target both
```

설치 결과:

- `~/.codex/skills/browserpliot/SKILL.md`
- `~/.agents/skills/browserpliot/SKILL.md`

로컬 개발/테스트(패키지 publish 전)에서는:

```bash
npm run create:browserpliot -- --target both --force
```

## 사용

- `Active Tab`, `DOM Snapshot`, `Screenshot Meta`
- `Open Claude` -> `Claude New Chat`로 Claude 새 대화 자동 진입
- `UI Click` 섹션에서 selector/index 입력 후 `ui.click` 실행
- `Net Start` -> 페이지 조작 -> `Net Stop` -> `Net Export`
- 결과는 패널 하단 JSON으로 표시

## 채팅-브릿지 실행 (옵션)

이제 로컬 브릿지를 켜면 터미널(채팅)에서 명령을 보내고, 확장 패널이 받아 실행할 수 있습니다.

1. 브릿지 서버 실행

```bash
npm run bridge:start
```

2. Chrome에서 확장 Side Panel을 열어 둠 (브릿지 폴링은 패널이 열려 있을 때 동작)

3. 명령 전송 예시

```bash
npm run bridge:send -- ui.click '{"selector":"a[href=\"/projects\"]","index":0}'
```

- 결과는 터미널 JSON과 확장 `Result` 영역 둘 다에 표시됩니다.

## BrowserPliot 포맷

- `BROWSERPLIOT.md` 파일에 BrowserPliot 명령 포맷/응답 포맷/MCP-Skills 기준을 정리했습니다.
- `AGENTS.md` 파일에 BrowserPliot 요청 시 출력/실행 포맷 규칙을 추가했습니다.

## Dev

```bash
npm run dev
```

- watch build 후 `chrome://extensions`에서 Reload

## Notes

- `network.*`는 `chrome.debugger`를 사용하므로 탭 디버거 attach 제약이 있습니다.
- 이미 다른 툴이 같은 탭에 디버거를 붙이고 있으면 실패할 수 있습니다.
- 이 버전은 로컬 CLI 연동(코덱스/클로드 직접 연결) 기능은 포함하지 않습니다.
