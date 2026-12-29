import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';

export function resolveRepoRoot(): string {
  const candidates = [
    resolve(process.cwd(), 'bundled-data'),
    resolve(process.cwd(), 'apps/web/bundled-data'),
    resolve(process.cwd(), '../..'),
    resolve(process.cwd()),
  ];
  for (const c of candidates) {
    if (existsSync(resolve(c, 'data/benchmark/vendors/vendors.json'))) {
      return c;
    }
  }
  return process.cwd();
}

export function loadJsonFile<T>(relPath: string, fallback: T): T {
  const root = resolveRepoRoot();
  const full = resolve(root, relPath);
  if (!existsSync(full)) return fallback;
  try {
    return JSON.parse(readFileSync(full, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

export interface TosDriftHistoryLine {
  date: string;
  captured_at: string;
  live_fetched: number;
  fetch_blocked: number;
  fetch_errors: number;
  drift_detected_count: number;
  sn19_block_number: number | null;
  sn19_block_hash: string | null;
  sn6_companies: number | null;
  sn45_items: number | null;
  snapshot_sha256: string;
}

export function loadTosDriftData(): {
  history: TosDriftHistoryLine[];
  latestSnapshot: Record<string, unknown> | null;
} {
  const root = resolveRepoRoot();
  const dir = resolve(root, 'evidence/tos-drift');
  const historyPath = resolve(dir, 'history.jsonl');
  const history: TosDriftHistoryLine[] = [];

  if (existsSync(historyPath)) {
    const lines = readFileSync(historyPath, 'utf8').split('\n').filter((l) => l.trim());
    for (const line of lines) {
      try {
        history.push(JSON.parse(line) as TosDriftHistoryLine);
      } catch {
        // skip malformed line
      }
    }
  }

  let latestSnapshot: Record<string, unknown> | null = null;
  if (existsSync(dir)) {
    const files = readdirSync(dir)
      .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
      .sort();
    if (files.length > 0) {
      try {
        latestSnapshot = JSON.parse(readFileSync(resolve(dir, files[files.length - 1]), 'utf8')) as Record<string, unknown>;
      } catch {
        latestSnapshot = null;
      }
    }
  }

  return { history, latestSnapshot };
}
