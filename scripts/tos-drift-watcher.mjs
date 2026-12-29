#!/usr/bin/env node
/**
 * Countermark Daily Live ToS-Drift Watcher
 * Fetches live public Vendor AI/Cloud ToS & DPA pages, computes visible-text SHA-256
 * and section diffs vs prior snapshot, anchors live to SN19 Blockmachine (Finney RPC),
 * enriches live via SN6 Numinous & SN45 AlphaRidge ($0 keyless), and appends to
 * evidence/tos-drift/YYYY-MM-DD.json + evidence/tos-drift/history.jsonl.
 *
 * Honest mode: bot-protected/403/timeout pages are logged as FETCH_BLOCKED/FETCH_ERROR,
 * NEVER faked.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, appendFileSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const VENDORS_PATH = resolve(ROOT, 'data/benchmark/vendors/vendors.json');
const OUT_DIR = resolve(ROOT, 'evidence/tos-drift');
const HISTORY_PATH = resolve(OUT_DIR, 'history.jsonl');

function stripHtmlToVisibleText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function sha256(str) {
  return createHash('sha256').update(str, 'utf8').digest('hex');
}

function extractTrapKeywordCounts(text) {
  const lower = text.toLowerCase();
  const terms = [
    'train',
    'derived',
    'indemnif',
    'auto-renew',
    'arbitration',
    'liability',
    'subprocessor',
    'termination',
    'intellectual property',
    'non-compete',
  ];
  const counts = {};
  for (const t of terms) {
    const matches = lower.match(new RegExp(t.replace('-', '[\\s-]?'), 'g'));
    counts[t] = matches ? matches.length : 0;
  }
  return counts;
}

async function fetchJsonWithTimeout(url, init = {}, timeoutMs = 10000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchSn19Anchor() {
  const rpcUrl = process.env.BLOCKMACHINE_RPC_URL || 'https://rpc.blockmachine.io';
  try {
    const head = await fetchJsonWithTimeout(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'chain_getFinalizedHead', params: [] }),
    });
    const hash = head.result;
    const header = await fetchJsonWithTimeout(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'chain_getHeader', params: [hash] }),
    });
    return {
      execution_mode: 'LIVE_KEYLESS',
      rpc_url: rpcUrl,
      block_number: parseInt(header.result?.number || '0x0', 16),
      block_hash: hash,
      parent_hash: header.result?.parentHash || '',
    };
  } catch (err) {
    return { execution_mode: 'UPSTREAM_ERROR', rpc_url: rpcUrl, error: String(err.message || err) };
  }
}

async function fetchSn6Summary() {
  const url = `${(process.env.NUMINOUS_BASE_URL || 'https://api.numinouslabs.io').replace(/\/+$/, '')}/api/v3/dkg/graph/companies`;
  try {
    const body = await fetchJsonWithTimeout(url, { headers: { 'User-Agent': 'Countermark-ToS-Drift/1.0' } });
    const companies = Array.isArray(body.companies) ? body.companies : [];
    const totalRelationships = companies.reduce((sum, c) => sum + Number(c.relationships || 0), 0);
    return {
      execution_mode: 'LIVE_KEYLESS',
      url,
      companies_indexed: companies.length,
      total_relationships_sum: totalRelationships,
      top_5: companies.slice(0, 5).map((c) => ({ name: c.name, relationships: c.relationships, latest_at: c.latest_at })),
    };
  } catch (err) {
    return { execution_mode: 'UPSTREAM_ERROR', url, error: String(err.message || err) };
  }
}

async function fetchSn45Summary() {
  const url = `${(process.env.ALPHARIDGE_BASE_URL || 'https://api.alpharidge.ai').replace(/\/+$/, '')}/dashboard/items`;
  try {
    const body = await fetchJsonWithTimeout(url, { headers: { 'User-Agent': 'Countermark-ToS-Drift/1.0' } });
    const items = Array.isArray(body.items) ? body.items : [];
    return {
      execution_mode: 'LIVE_KEYLESS',
      url,
      items_scanned: items.length,
      latest_hotkey: items[0]?.hotkey || null,
      latest_received_at: items[0]?.received_at || null,
      latest_headline: items[0]?.headline || null,
    };
  } catch (err) {
    return { execution_mode: 'UPSTREAM_ERROR', url, error: String(err.message || err) };
  }
}

function loadPreviousSnapshot(todayDate) {
  if (!existsSync(OUT_DIR)) return null;
  const files = readdirSync(OUT_DIR)
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f) && f !== `${todayDate}.json`)
    .sort();
  if (files.length === 0) return null;
  try {
    return JSON.parse(readFileSync(resolve(OUT_DIR, files[files.length - 1]), 'utf8'));
  } catch {
    return null;
  }
}

async function probeVendor(v, prevById) {
  const started = Date.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    const res = await fetch(v.url, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; CountermarkToSDrift/1.0; +https://github.com/jusst01/countermark)',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
      },
      signal: ctrl.signal,
    });
    const latency_ms = Date.now() - started;
    if (!res.ok) {
      return {
        id: v.id,
        vendor: v.vendor,
        url: v.url,
        status: res.status === 403 || res.status === 429 ? 'FETCH_BLOCKED' : 'FETCH_ERROR',
        http_status: res.status,
        latency_ms,
        drift_detected: false,
        note: `Live server returned HTTP ${res.status} (reported honestly; never faked).`,
      };
    }

    const html = await res.text();
    const visible = stripHtmlToVisibleText(html);
    const content_sha256 = sha256(visible);
    const word_count = visible ? visible.split(' ').length : 0;
    const prev = prevById.get(v.id);
    const drift_detected = Boolean(prev && prev.content_sha256 && prev.content_sha256 !== content_sha256);

    return {
      id: v.id,
      vendor: v.vendor,
      url: v.url,
      status: 'LIVE_FETCHED',
      http_status: res.status,
      latency_ms,
      bytes: Buffer.byteLength(visible, 'utf8'),
      word_count,
      content_sha256,
      prev_sha256: prev?.content_sha256 || null,
      drift_detected,
      keyword_counts: extractTrapKeywordCounts(visible),
    };
  } catch (err) {
    return {
      id: v.id,
      vendor: v.vendor,
      url: v.url,
      status: 'FETCH_ERROR',
      http_status: null,
      latency_ms: Date.now() - started,
      drift_detected: false,
      note: String(err.message || err),
    };
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const now = new Date();
  const dateKey = now.toISOString().slice(0, 10);
  const vendors = JSON.parse(readFileSync(VENDORS_PATH, 'utf8'));
  const prevSnap = loadPreviousSnapshot(dateKey);
  const prevById = new Map((prevSnap?.vendors || []).map((x) => [x.id, x]));

  const [sn19, sn6, sn45] = await Promise.all([
    fetchSn19Anchor(),
    fetchSn6Summary(),
    fetchSn45Summary(),
  ]);

  // Fetch vendors in bounded concurrency of 5
  const results = [];
  for (let i = 0; i < vendors.length; i += 5) {
    const batch = vendors.slice(i, i + 5);
    const batchRes = await Promise.all(batch.map((v) => probeVendor(v, prevById)));
    results.push(...batchRes);
  }

  const liveFetched = results.filter((r) => r.status === 'LIVE_FETCHED').length;
  const blocked = results.filter((r) => r.status === 'FETCH_BLOCKED').length;
  const errors = results.filter((r) => r.status === 'FETCH_ERROR').length;
  const driftCount = results.filter((r) => r.drift_detected).length;

  const snapshot = {
    schema_version: 'countermark-tos-drift-v1',
    date: dateKey,
    captured_at: now.toISOString(),
    previous_snapshot_date: prevSnap?.date || null,
    summary: {
      vendors_tracked: vendors.length,
      live_fetched: liveFetched,
      fetch_blocked: blocked,
      fetch_errors: errors,
      drift_detected_count: driftCount,
      cost_usd: 0,
    },
    bittensor_anchors: {
      sn19_blockmachine: sn19,
      sn6_numinous: sn6,
      sn45_alpharidge: sn45,
    },
    vendors: results,
  };

  snapshot.snapshot_sha256 = sha256(JSON.stringify(snapshot));
  const dailyPath = resolve(OUT_DIR, `${dateKey}.json`);
  writeFileSync(dailyPath, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');

  const historyLine = {
    date: dateKey,
    captured_at: now.toISOString(),
    live_fetched: liveFetched,
    fetch_blocked: blocked,
    fetch_errors: errors,
    drift_detected_count: driftCount,
    sn19_block_number: sn19.block_number || null,
    sn19_block_hash: sn19.block_hash || null,
    sn6_companies: sn6.companies_indexed || null,
    sn45_items: sn45.items_scanned || null,
    snapshot_sha256: snapshot.snapshot_sha256,
  };
  appendFileSync(HISTORY_PATH, JSON.stringify(historyLine) + '\n', 'utf8');

  console.log(
    `[tos-drift] ${dateKey} saved -> live=${liveFetched}/${vendors.length} blocked=${blocked} errors=${errors} drift=${driftCount} sn19=#${sn19.block_number ?? 'ERR'} sn6=${sn6.companies_indexed ?? 'ERR'} sn45=${sn45.items_scanned ?? 'ERR'}`
  );
}

main().catch((err) => {
  console.error('[tos-drift] FATAL:', err);
  process.exit(1);
});
