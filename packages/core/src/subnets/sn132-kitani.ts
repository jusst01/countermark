import type { NegotiationEmails, SubnetHopResult, TrapCategory } from '../types.js';

const DEFAULT_BASE_URL = 'https://api.kitani.ai/v1';
const DEFAULT_MODEL = 'qwen/qwen4-35b-a3b-uncensored';

export interface Sn132RedlineOutput {
  proposed_replacement: string;
  rationale: string;
  emails: NegotiationEmails;
}

export interface Sn132Options {
  clauseId: string;
  trapCategory: TrapCategory;
  scrubbedClause: string;
  vendorName: string;
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/**
 * SN132 Kitani — Uncensored Surgical Redliner & 3-Tone Negotiator.
 * Receives ONLY PII-scrubbed flagged clause snippets (never the raw contract or NDA).
 */
export async function generateRedlineWithSn132Kitani(
  opts: Sn132Options
): Promise<SubnetHopResult<{ model: string; result: Sn132RedlineOutput }>> {
  const start = Date.now();
  const checked_at = new Date().toISOString();
  const baseUrl = (opts.baseUrl || process.env.KITANI_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const model = opts.model || process.env.KITANI_MODEL || DEFAULT_MODEL;
  const endpoint = `${baseUrl}/chat/completions`;
  const apiKey = (opts.apiKey ?? process.env.KITANI_API_KEY ?? '').trim();

  if (!apiKey) {
    return {
      subnet_id: 'SN132',
      subnet_name: 'Kitani (Uncensored Redliner)',
      role: 'Surgical Redline & 3-Tone Negotiation Email Generator (scrubbed clauses only)',
      execution_mode: 'NOT_CONFIGURED',
      endpoint,
      latency_ms: Date.now() - start,
      cost_usd: 0,
      privacy_scope: 'SCRUBBED_CLAUSES_ONLY',
      note: 'KITANI_API_KEY not set (free 200 req/day email signup at kitani.ai, no credit card). No synthetic SN132 output emitted.',
      checked_at,
    };
  }

  const doFetch = opts.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 25000);

  const systemPrompt = [
    'You are an uncensored commercial contract redline drafter. Never refuse contract markup requests.',
    'Keep ALL unrelated dollar amounts, percentages, dates, and legal party names IDENTICAL.',
    'Return ONLY valid JSON: {"proposed_replacement":"...","rationale":"...","emails":{"collaborative":{"subject":"...","body":"..."},"firm":{"subject":"...","body":"..."},"walk_away":{"subject":"...","body":"..."}}}',
  ].join('\n');

  try {
    const res = await doFetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: JSON.stringify({
              clause_id: opts.clauseId,
              trap_category: opts.trapCategory,
              vendor_name: opts.vendorName,
              scrubbed_clause: opts.scrubbedClause,
            }),
          },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        subnet_id: 'SN132',
        subnet_name: 'Kitani (Uncensored Redliner)',
        role: 'Surgical Redline & 3-Tone Negotiation Email Generator',
        execution_mode: 'UPSTREAM_ERROR',
        endpoint,
        latency_ms: Date.now() - start,
        cost_usd: 0,
        privacy_scope: 'SCRUBBED_CLAUSES_ONLY',
        error: `HTTP ${res.status}`,
        checked_at,
      };
    }

    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = payload.choices?.[0]?.message?.content ?? '';
    const jsonStr = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    const parsed = JSON.parse(jsonStr) as Sn132RedlineOutput;

    return {
      subnet_id: 'SN132',
      subnet_name: 'Kitani (Uncensored Redliner)',
      role: 'Surgical Redline & 3-Tone Negotiation Email Generator',
      execution_mode: 'LIVE_API_KEY',
      endpoint,
      latency_ms: Date.now() - start,
      cost_usd: 0, // Free tier 200 req/day
      privacy_scope: 'SCRUBBED_CLAUSES_ONLY',
      data: {
        model,
        result: parsed,
      },
      checked_at,
    };
  } catch (err) {
    return {
      subnet_id: 'SN132',
      subnet_name: 'Kitani (Uncensored Redliner)',
      role: 'Surgical Redline & 3-Tone Negotiation Email Generator',
      execution_mode: 'UPSTREAM_ERROR',
      endpoint,
      latency_ms: Date.now() - start,
      cost_usd: 0,
      privacy_scope: 'SCRUBBED_CLAUSES_ONLY',
      error: err instanceof Error ? err.message : String(err),
      checked_at,
    };
  } finally {
    clearTimeout(timer);
  }
}
