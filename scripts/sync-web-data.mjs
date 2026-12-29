#!/usr/bin/env node
/**
 * Syncs repository benchmark corpus & evidence snapshots into
 * apps/web/bundled-data/ so Vercel serverless functions reliably trace and
 * serve them under rootDirectory: "apps/web".
 * Gracefully no-ops if source directories are absent and bundled-data already exists.
 */
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const DEST = resolve(ROOT, 'apps/web/bundled-data');

const srcBenchmark = resolve(ROOT, 'data/benchmark');
const srcEvidence = resolve(ROOT, 'evidence');

if (!existsSync(srcBenchmark) && !existsSync(srcEvidence)) {
  if (existsSync(DEST)) {
    console.log('[sync-web-data] Root sources absent; keeping existing apps/web/bundled-data.');
    process.exit(0);
  }
  console.warn('[sync-web-data] Neither root sources nor apps/web/bundled-data found.');
  process.exit(0);
}

rmSync(DEST, { recursive: true, force: true });
mkdirSync(DEST, { recursive: true });

if (existsSync(srcBenchmark)) {
  cpSync(srcBenchmark, resolve(DEST, 'data/benchmark'), { recursive: true });
}

if (existsSync(srcEvidence)) {
  cpSync(srcEvidence, resolve(DEST, 'evidence'), {
    recursive: true,
    filter: (src) => !src.endsWith('cron.log'),
  });
}

console.log(`[sync-web-data] Synced data/benchmark & evidence -> ${DEST}`);
