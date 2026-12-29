import type { AlphaRidgeIntel, AlphaRidgeItem, SubnetHopResult } from '../types.js';

const DEFAULT_BASE_URL = 'https://api.alpharidge.ai';

interface RawAlphaRidgeItem {
  id?: string | number;
  hotkey?: string;
  coldkey?: string;
  category?: string;
  headline?: string;
  verification?: string;
  verification_status?: string;
  received_at?: string;
  receipt?: { body_sha256?: string };
}

export interface Sn45Options {
  vendorName: string;
  subprocessors?: string[];
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/**
 * SN45 AlphaRidge — Miner-Verified Market, Legal & Regulatory News Feed (FREE KEYLESS LIVE).
 * Receives ONLY vendor/subprocessor names (never contract text).
 */
export async function querySn45AlphaRidgeFeed(
  opts: Sn45Options
): Promise<SubnetHopResult<AlphaRidgeIntel>> {
  const start = Date.now();
  const checked_at = new Date().toISOString();
  const baseUrl = (opts.baseUrl || process.env.ALPHARIDGE_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const endpoint = `${baseUrl}/dashboard/items`;
  const doFetch = opts.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 12000);

  const terms = [opts.vendorName, ...(opts.subprocessors ?? [])]
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length >= 3);

  try {
    const res = await doFetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json', 'User-Agent': 'Countermark/1.0' },
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        subnet_id: 'SN45',
        subnet_name: 'AlphaRidge (Verified News)',
        role: 'Miner-Verified News & Regulatory Event Feed',
        execution_mode: 'UPSTREAM_ERROR',
        endpoint,
        latency_ms: Date.now() - start,
        cost_usd: 0,
        privacy_scope: 'VENDOR_NAME_ONLY',
        error: `HTTP ${res.status}`,
        checked_at,
      };
    }

    const body = (await res.json()) as { items?: RawAlphaRidgeItem[] };
    const items = Array.isArray(body.items) ? body.items : [];

    const matching_items: AlphaRidgeItem[] = [];
    for (const raw of items) {
      const headline = String(raw.headline ?? '');
      const haystack = `${headline} ${String(raw.category ?? '')}`.toLowerCase();
      if (terms.some((term) => haystack.includes(term))) {
        matching_items.push({
          id: String(raw.id ?? ''),
          hotkey: String(raw.hotkey ?? ''),
          coldkey: String(raw.coldkey ?? ''),
          category: String(raw.category ?? 'general'),
          headline,
          verification: String(raw.verification ?? 'unknown'),
          verification_status: String(raw.verification_status ?? 'unknown'),
          received_at: String(raw.received_at ?? ''),
          body_sha256: raw.receipt?.body_sha256,
        });
      }
    }

    const latest = items[0];

    return {
      subnet_id: 'SN45',
      subnet_name: 'AlphaRidge (Verified News)',
      role: 'Miner-Verified News & Regulatory Event Feed',
      execution_mode: 'LIVE_KEYLESS',
      endpoint,
      latency_ms: Date.now() - start,
      cost_usd: 0,
      privacy_scope: 'VENDOR_NAME_ONLY',
      data: {
        queried_vendor: opts.vendorName,
        matching_items: matching_items.slice(0, 10),
        total_live_items_scanned: items.length,
        latest_verified_hotkey: latest?.hotkey ? String(latest.hotkey) : undefined,
        latest_item_at: latest?.received_at ? String(latest.received_at) : undefined,
        note:
          matching_items.length > 0
            ? `Found ${matching_items.length} miner-submitted item(s) matching vendor terms across ${items.length} live feed items.`
            : `0 matching items in the latest ${items.length} live AlphaRidge miner-verified items (honestly reported; feed is live).`,
      },
      checked_at,
    };
  } catch (err) {
    return {
      subnet_id: 'SN45',
      subnet_name: 'AlphaRidge (Verified News)',
      role: 'Miner-Verified News & Regulatory Event Feed',
      execution_mode: 'UPSTREAM_ERROR',
      endpoint,
      latency_ms: Date.now() - start,
      cost_usd: 0,
      privacy_scope: 'VENDOR_NAME_ONLY',
      error: err instanceof Error ? err.message : String(err),
      checked_at,
    };
  } finally {
    clearTimeout(timer);
  }
}
