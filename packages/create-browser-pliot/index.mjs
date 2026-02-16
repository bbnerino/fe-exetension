#!/usr/bin/env node

import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SKILL_NAME = 'browserpliot';

function parseArgs(argv) {
  const options = {
    target: 'both',
    force: false,
    dryRun: false,
    codexHome: process.env.CODEX_HOME || ''
  };

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === '--force') {
      options.force = true;
      continue;
    }

    if (token === '--dry-run') {
      options.dryRun = true;
      continue;
    }

    if (token === '--target') {
      const value = argv[index + 1];
      if (!value) {
        throw new Error('--target requires codex|agents|both');
      }
      if (!['codex', 'agents', 'both'].includes(value)) {
        throw new Error(`invalid --target value: ${value}`);
      }
      options.target = value;
      index += 1;
      continue;
    }

    if (token === '--codex-home') {
      const value = argv[index + 1];
      if (!value) {
        throw new Error('--codex-home requires a path');
      }
      options.codexHome = value;
      index += 1;
      continue;
    }

    if (token === '--help' || token === '-h') {
      options.help = true;
      continue;
    }

    throw new Error(`unknown option: ${token}`);
  }

  return options;
}

function resolveTargets(options) {
  const home = os.homedir();
  const codexHome = options.codexHome || path.join(home, '.codex');

  const targets = [];
  if (options.target === 'codex' || options.target === 'both') {
    targets.push({
      name: 'codex',
      baseDir: path.join(codexHome, 'skills')
    });
  }

  if (options.target === 'agents' || options.target === 'both') {
    targets.push({
      name: 'agents',
      baseDir: path.join(home, '.agents', 'skills')
    });
  }

  return targets;
}

async function ensureDir(dirPath, dryRun) {
  if (dryRun) {
    return;
  }

  await fs.mkdir(dirPath, { recursive: true });
}

async function exists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function copyTemplate(skillDir, dryRun) {
  const templatePath = path.join(__dirname, 'templates', 'SKILL.md');
  const content = await fs.readFile(templatePath, 'utf8');
  if (dryRun) {
    return;
  }
  await fs.writeFile(path.join(skillDir, 'SKILL.md'), content, 'utf8');
}

async function installTarget(target, options) {
  await ensureDir(target.baseDir, options.dryRun);
  const skillDir = path.join(target.baseDir, SKILL_NAME);
  const skillExists = await exists(skillDir);

  if (skillExists && !options.force) {
    return {
      target: target.name,
      skillDir,
      status: 'skipped',
      reason: 'already exists (use --force to overwrite)'
    };
  }

  if (!options.dryRun) {
    await fs.rm(skillDir, { recursive: true, force: true });
    await fs.mkdir(skillDir, { recursive: true });
  }

  await copyTemplate(skillDir, options.dryRun);

  return {
    target: target.name,
    skillDir,
    status: options.dryRun ? 'planned' : 'installed'
  };
}

function printHelp() {
  console.log('create-browser-pliot');
  console.log('');
  console.log('Install BrowserPliot skill into local CLI skill directories.');
  console.log('');
  console.log('Usage:');
  console.log('  npx create-browser-pliot [options]');
  console.log('');
  console.log('Options:');
  console.log('  --target codex|agents|both   Install destination (default: both)');
  console.log('  --codex-home <path>          Override CODEX_HOME');
  console.log('  --force                      Overwrite existing skill directory');
  console.log('  --dry-run                    Print planned actions only');
  console.log('  -h, --help                   Show help');
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }

  const targets = resolveTargets(options);
  const results = [];
  for (const target of targets) {
    // Sequential install keeps logs deterministic and easier to debug for users.
    // eslint-disable-next-line no-await-in-loop
    const result = await installTarget(target, options);
    results.push(result);
  }

  for (const result of results) {
    if (result.status === 'installed') {
      console.log(`[installed] ${result.target}: ${result.skillDir}`);
      continue;
    }

    if (result.status === 'planned') {
      console.log(`[dry-run] ${result.target}: ${result.skillDir}`);
      continue;
    }

    console.log(`[skipped] ${result.target}: ${result.reason} (${result.skillDir})`);
  }

  console.log('');
  console.log('Next step: restart your CLI tool to load newly installed skills.');
}

main().catch((error) => {
  console.error(`[create-browser-pliot] ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
