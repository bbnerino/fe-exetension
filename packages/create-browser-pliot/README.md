# create-browser-pliot

Install BrowserPliot skill files into local CLI skill directories.

## Usage

```bash
npx create-browser-pliot@latest --target both
```

## Options

- `--target codex|agents|both` (default: `both`)
- `--codex-home <path>`
- `--force`
- `--dry-run`

## Output Paths

- Codex: `$CODEX_HOME/skills/browserpliot` (default: `~/.codex/skills/browserpliot`)
- Agents: `~/.agents/skills/browserpliot`
