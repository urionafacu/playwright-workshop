import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const LOCAL = path.join(ROOT, 'playwright.env.json');
const DIST = path.join(ROOT, 'playwright.env.dist.json');

type JsonEnv = Record<string, unknown>;

type ParseFileResult = { kind: 'ok'; data: JsonEnv } | { kind: 'empty' } | { kind: 'error' };

function parseJsonEnvFile(filePath: string): ParseFileResult {
  const raw = fs.readFileSync(filePath, 'utf8');
  if (raw.trim() === '') {
    return { kind: 'empty' };
  }
  try {
    return { kind: 'ok', data: JSON.parse(raw) as JsonEnv };
  } catch {
    return { kind: 'error' };
  }
}

/**
 * Precedence: existing process.env (shell / CI) wins over file values.
 * File priority: playwright.env.json if present and has at least one key, else playwright.env.dist.json.
 * If playwright.env.json is empty, invalid, or is `{}` we use the dist file (like omitting the local file).
 */
function loadJsonLayer(): JsonEnv {
  if (fs.existsSync(LOCAL)) {
    const local = parseJsonEnvFile(LOCAL);
    if (local.kind === 'ok' && Object.keys(local.data).length > 0) {
      return local.data;
    }
    if (local.kind === 'error') {
      console.warn(
        `[playwright] ${path.basename(LOCAL)} is not valid JSON; using ${path.basename(DIST)} if available.`,
      );
    }
  }
  if (fs.existsSync(DIST)) {
    const dist = parseJsonEnvFile(DIST);
    if (dist.kind === 'ok') {
      return dist.data;
    }
  }
  return {};
}

function applyToProcessEnv(data: JsonEnv): void {
  for (const [key, value] of Object.entries(data)) {
    if (typeof value !== 'string' || value.trim() === '') {
      continue;
    }
    const current = process.env[key];
    if (current === undefined || current === '') {
      process.env[key] = value;
    }
  }
}

function aliasCredentialKeysIfNeeded(): void {
  if (!process.env.E2E_USER_EMAIL?.trim() && process.env.USER_EMAIL?.trim()) {
    process.env.E2E_USER_EMAIL = process.env.USER_EMAIL.trim();
  }
  if (!process.env.E2E_USER_PASSWORD && process.env.USER_PASSWORD) {
    process.env.E2E_USER_PASSWORD = process.env.USER_PASSWORD;
  }
}

applyToProcessEnv(loadJsonLayer());
aliasCredentialKeysIfNeeded();
