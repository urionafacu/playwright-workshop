import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const LOCAL = path.join(ROOT, 'playwright.env.json');
const DIST = path.join(ROOT, 'playwright.env.dist.json');

type JsonEnv = Record<string, unknown>;

function readJsonFile(filePath: string): JsonEnv {
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as JsonEnv;
}

/**
 * Precedence: existing process.env (shell / CI) wins over file values.
 * File priority: playwright.env.json if present, else playwright.env.dist.json.
 */
function loadJsonLayer(): JsonEnv {
  if (fs.existsSync(LOCAL)) {
    return readJsonFile(LOCAL);
  }
  if (fs.existsSync(DIST)) {
    return readJsonFile(DIST);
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

applyToProcessEnv(loadJsonLayer());
