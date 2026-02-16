# BrowserPliot Architecture

## 목표

사용자가 확장만 설치하면 바로 브라우저 도구를 사용할 수 있게 한다.

## 구성

1. Extension (MV3)
- `src/background.ts`
  - 브라우저 도구 실행기
  - `chrome.debugger` 기반 네트워크 캡처
  - `chrome.scripting` 기반 DOM 스냅샷
  - `chrome.tabs.captureVisibleTab` 기반 스크린샷
- `src/App.tsx`
  - 사이드패널 UI
  - 도구 실행 버튼 + 결과 출력

## 프로토콜

- Side panel -> background: `chrome.runtime.sendMessage`
  - `PANEL_GET_STATE`
  - `PANEL_RUN_TOOL`
- Optional local bridge:
  - Terminal/CLI -> `scripts/bridge-server.mjs` (`/enqueue`)
  - Side panel -> bridge poll (`/next`) -> tool 실행 -> bridge 결과 (`/result`)
- Optional CLI skill bootstrap:
  - `npx create-browser-pliot@latest --target both`
  - installs BrowserPliot `SKILL.md` into local CLI skills paths

## 지원 도구

- `tab.getActive`
- `tab.navigate`
- `dom.get`
- `screenshot.capture`
- `ui.click`
- `ui.type`
- `ui.pressEnter`
- `automation.claude.newChat`
- `network.start`
- `network.stop`
- `network.export`
- `network.clear`

## 제약

- `network.*`는 디버거 동시 점유 제약 존재
- 로컬 브릿지(`bridge-server.mjs`)는 확장 패널이 열려 있을 때만 폴링 실행
