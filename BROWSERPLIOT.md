# BrowserPliot Usage Format

`BrowserPliot`를 채팅/CLI에서 일관되게 쓰기 위한 포맷 가이드입니다.

## MCP vs Skills

- 현재 프로젝트에서는 `MCP 등록`이 필수 아닙니다.
- 기본 경로는 `Bridge`입니다.
  - 명령 전송: `npm run bridge:send -- <method> '<jsonParams>'`
  - 확장 패널이 명령을 폴링해 실행합니다.
- 배포 시에는 `Skills` 자동 설치를 권장합니다.
  - `npx create-browser-pliot@latest --target both`
  - 이 명령이 사용자 로컬 `skills` 경로에 BrowserPliot `SKILL.md`를 생성합니다.

## Standard Command Format

채팅에서 BrowserPliot 명령을 요청할 때 아래 JSON 포맷을 기준으로 합니다.

```json
{
  "method": "ui.click",
  "params": {
    "selector": "a[href=\"/projects\"]",
    "index": 0
  },
  "reason": "프로젝트 페이지로 이동하기 위해"
}
```

## CLI Execution Format

```bash
npm run bridge:send -- <method> '<jsonParams>'
```

예시:

```bash
npm run bridge:send -- automation.claude.newChat '{}'
npm run bridge:send -- ui.click '{"selector":"a[href=\"/projects\"]","index":0}'
npm run bridge:send -- ui.type '{"selector":"[data-testid=\"chat-input\"]","text":"테스트","clear":true,"pressEnter":true}'
```

## Standard Result Format

실행 결과는 아래 필드로 요약합니다.

```json
{
  "id": 12,
  "method": "ui.click",
  "ok": true,
  "url": "https://claude.ai/projects",
  "summary": "프로젝트 버튼 클릭 성공"
}
```

## Recommended Flow

1. 브릿지 서버 실행: `npm run bridge:start`
2. Chrome 확장 Side Panel 열기
3. 표준 명령 포맷으로 `bridge:send` 실행
4. 결과를 표준 결과 포맷으로 기록

## Supported Methods (Current)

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
