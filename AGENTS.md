# BrowserPliot Agent Rules

When the user asks to use BrowserPliot, follow `BROWSERPLIOT.md`.

## Required Output Format

1. Show intended command payload as JSON.
2. Show exact `bridge:send` CLI command.
3. Show result summary with:
   - `id`
   - `method`
   - `ok`
   - `summary`

## Execution Path

- Start bridge if needed: `npm run bridge:start`
- Send command: `npm run bridge:send -- <method> '<jsonParams>'`
- Validate on active Chrome tab with BrowserPliot side panel open.
