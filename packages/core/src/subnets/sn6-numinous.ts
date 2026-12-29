import type { CorporateCompanyMatch, NuminousIntel, SubnetHopResult } from '../types.js';

const DEFAULT_BASE_URL = 'https://api.numinouslabs.io';

const ENTITY_ALIASES: Record<string, string[]> = {
  aws: ['amazon'],
  'amazon web services': ['amazon'],
  gcp: ['google'],
  'google cloud': ['google'],
  alphabet: ['google'],
  azure: ['microsoft'],
  github: ['microsoft'],
  facebook: ['meta'],
  instagram: ['meta'],
  whatsapp: ['meta'],
  chatgpt: ['openai'],
  claude: ['anthropic'],
};

interface RawNuminousCompany {
  entity_id?: string;
  name?: string;
  relationships?: number;
  relationships_last_week?: number;
  latest_at?: string;
}

export interface Sn6Options {
  entities: string[];
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/**
 * SN6 Numinous — Corporate & Subprocessor Knowledge Graph (FREE KEYLESS LIVE).
 * Receives ONLY vendor/subprocessor names (never contract text).
 */
export async function querySn6NuminousGraph(
  opts: Sn6Options
): Promise<SubnetHopResult<NuminousIntel>> {
  const start = Date.now();
  const checked_at = new Date().toISOString();
  const baseUrl = (opts.baseUrl || process.env.NUMINOUS_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const endpoint = `${baseUrl}/api/v3/dkg/graph/companies`;
  const doFetch = opts.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 12000);

  const cleanedEntities = [...new Set(opts.entities.map((e) => e.trim()).filter(Boolean))];

  try {
    const res = await doFetch(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json', 'User-Agent': 'Countermark/1.0' },
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        subnet_id: 'SN6',
        subnet_name: 'Numinous (Corporate Graph)',
        role: 'Vendor & Subprocessor Corporate Relationship Mapping',
        execution_mode: 'UPSTREAM_ERROR',
        endpoint,
        latency_ms: Date.now() - start,
        cost_usd: 0,
        privacy_scope: 'VENDOR_NAME_ONLY',
        error: `HTTP ${res.status}`,
        checked_at,
      };
    }

    const body = (await res.json()) as { companies?: RawNuminousCompany[] };
    const companies = Array.isArray(body.companies) ? body.companies : [];
    const seenIds = new Set<string>();
    const matches: CorporateCompanyMatch[] = [];

    for (const rawQuery of cleanedEntities) {
      const lowerQ = rawQuery.toLowerCase();
      const aliasTargets = new Set<string>([lowerQ, ...(ENTITY_ALIASES[lowerQ] ?? [])]);
      for (const [k, vals] of Object.entries(ENTITY_ALIASES)) {
        if (lowerQ.includes(k)) {
          for (const v of vals) aliasTargets.add(v);
        }
      }

      for (const comp of companies) {
        const compName = String(comp.name ?? '');
        const compLower = compName.toLowerCase();
        const entityId = String(comp.entity_id ?? compName);
        if (!compName || seenIds.has(entityId)) continue;

        let matchedAlias: string | undefined;
        for (const t of aliasTargets) {
          if (t.length < 3) continue;
          const escaped = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const wordBoundaryHit =
            t.length === 3
              ? compLower === t
              : compLower === t || new RegExp(`\\b${escaped}\\b`, 'i').test(compLower);
          if (wordBoundaryHit) {
            matchedAlias = lowerQ !== compLower ? rawQuery : undefined;
            seenIds.add(entityId);
            matches.push({
              entity_id: entityId,
              name: compName,
              relationships: Number(comp.relationships ?? 0),
              relationships_last_week: Number(comp.relationships_last_week ?? 0),
              latest_at: String(comp.latest_at ?? checked_at),
              matched_alias: matchedAlias,
            });
            break;
          }
        }
      }
    }

    matches.sort((a, b) => b.relationships - a.relationships);

    return {
      subnet_id: 'SN6',
      subnet_name: 'Numinous (Corporate Graph)',
      role: 'Vendor & Subprocessor Corporate Relationship Mapping',
      execution_mode: 'LIVE_KEYLESS',
      endpoint,
      latency_ms: Date.now() - start,
      cost_usd: 0,
      privacy_scope: 'VENDOR_NAME_ONLY',
      data: {
        queried_entities: cleanedEntities,
        matches,
        total_companies_indexed: companies.length,
        note:
          matches.length > 0
            ? `Found ${matches.length} corporate graph match(es) across ${companies.length} top indexed entities on SN6 Numinous.`
            : `0 matches among the ${companies.length} top indexed entities (private SMBs are reported honestly as 0 matches).`,
      },
      checked_at,
    };
  } catch (err) {
    return {
      subnet_id: 'SN6',
      subnet_name: 'Numinous (Corporate Graph)',
      role: 'Vendor & Subprocessor Corporate Relationship Mapping',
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
