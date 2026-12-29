import type { DesearchHit, DesearchIntel, SubnetHopResult, TrapCategory } from '../types.js';

const DEFAULT_BASE_URL = 'https://api.desearch.ai';

export interface Sn22Options {
  vendorName: string;
  trapCategories: TrapCategory[];
  apiKey?: string;
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/**
 * SN22 Desearch — Plug-and-Play Subnet #7: Live Web & X OSINT.
 * CRITICAL PER OPENAPI SPEC: Auth header MUST be `Authorization: <DESEARCH_API_KEY>`
 * with NO `Bearer ` prefix!
 * Receives ONLY vendor name + trap categories (zero contract text leaks).
 */
export async function searchSn22DesearchOsint(
  opts: Sn22Options
): Promise<SubnetHopResult<DesearchIntel>> {
  const start = Date.now();
  const checked_at = new Date().toISOString();
  const baseUrl = (opts.baseUrl || process.env.DESEARCH_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const endpoint = `${baseUrl}/search`;
  const apiKey = (opts.apiKey ?? process.env.DESEARCH_API_KEY ?? '').trim();

  if (!apiKey) {
    return {
      subnet_id: 'SN22',
      subnet_name: 'Desearch (Plug-and-Play #7)',
      role: 'Live Web & X Breach / Unpaid-Invoice / Silent ToS-Change OSINT',
      execution_mode: 'NOT_CONFIGURED',
      endpoint,
      latency_ms: Date.now() - start,
      cost_usd: 0,
      privacy_scope: 'VENDOR_NAME_ONLY',
      note: 'DESEARCH_API_KEY not set (optional Subnet #7; auto-activates 7/7 LIVE with no refactor when key is added).',
      checked_at,
    };
  }

  const sanitizedVendor = opts.vendorName.trim().slice(0, 80) || 'SaaS vendor';
  const topCats = opts.trapCategories.slice(0, 2).map((c) => c.replace(/_/g, ' ')).join(' ');
  const query = `"${sanitizedVendor}" (terms of service change OR data breach OR lawsuit OR unpaid invoice) ${topCats}`.trim();

  const doFetch = opts.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 15000);

  try {
    const res = await doFetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // EXACT OpenAPI contract: raw key, NO "Bearer " prefix!
        Authorization: apiKey,
      },
      body: JSON.stringify({
        query,
        num_results: 5,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        subnet_id: 'SN22',
        subnet_name: 'Desearch (Plug-and-Play #7)',
        role: 'Live Web & X Breach / Unpaid-Invoice / Silent ToS-Change OSINT',
        execution_mode: 'UPSTREAM_ERROR',
        endpoint,
        latency_ms: Date.now() - start,
        cost_usd: 0,
        privacy_scope: 'VENDOR_NAME_ONLY',
        error: `HTTP ${res.status}`,
        checked_at,
      };
    }

    const body = (await res.json()) as {
      data?: Array<{ title?: string; link?: string; url?: string; snippet?: string; date?: string }>;
      results?: Array<{ title?: string; link?: string; url?: string; snippet?: string; date?: string }>;
    };
    const rawList = body.data ?? body.results ?? [];
    const hits: DesearchHit[] = rawList.slice(0, 5).map((item) => {
      const url = String(item.url ?? item.link ?? '');
      return {
        title: String(item.title ?? url),
        url,
        snippet: String(item.snippet ?? ''),
        source: url.includes('x.com') || url.includes('twitter.com') ? 'x' : 'web',
        published_at: item.date ? String(item.date) : undefined,
      };
    });

    return {
      subnet_id: 'SN22',
      subnet_name: 'Desearch (Plug-and-Play #7)',
      role: 'Live Web & X Breach / Unpaid-Invoice / Silent ToS-Change OSINT',
      execution_mode: 'LIVE_API_KEY',
      endpoint,
      latency_ms: Date.now() - start,
      cost_usd: 0.0025,
      privacy_scope: 'VENDOR_NAME_ONLY',
      data: {
        query,
        hits,
        note: `Returned ${hits.length} live OSINT result(s) for vendor-only query (zero contract text transmitted).`,
      },
      checked_at,
    };
  } catch (err) {
    return {
      subnet_id: 'SN22',
      subnet_name: 'Desearch (Plug-and-Play #7)',
      role: 'Live Web & X Breach / Unpaid-Invoice / Silent ToS-Change OSINT',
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
