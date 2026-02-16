---
name: browserpliot
description: BrowserPliot bridge control format for browser automation tasks (click, type, navigate, capture)
---

# BrowserPliot Skill

Use this skill when the user asks to control the browser through BrowserPliot extension + bridge.

## Preconditions

1. Bridge server is running on `http://127.0.0.1:4317`
2. Chrome extension side panel is open
3. Target browser tab is active

## Required Response Format

When executing BrowserPliot tasks, respond in this order:

1. Intended command payload (JSON)
2. Exact execution command (`npm run bridge:send -- <method> '<jsonParams>'`)
3. Result summary with:
   - `id`
   - `method`
   - `ok`
   - `summary`

## Standard Payload

```json
{
  "method": "ui.click",
  "params": {
    "selector": "a[href=\"/projects\"]",
    "index": 0
  },
  "reason": "프로젝트 페이지 이동"
}
```

## Common Commands

```bash
npm run bridge:send -- automation.claude.newChat '{}'
npm run bridge:send -- ui.click '{"selector":"a[href=\"/projects\"]","index":0}'
npm run bridge:send -- ui.type '{"selector":"[data-testid=\"chat-input\"]","text":"테스트","clear":true,"pressEnter":true}'
npm run bridge:send -- tab.getActive '{}'
```

## Supported Methods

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

## Safety

- Never assume selector correctness; verify with `dom.get` when click/type fails.
- If bridge timeout occurs, ask user to keep side panel open and retry.
