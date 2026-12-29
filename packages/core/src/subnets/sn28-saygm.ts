import type { ExtractedClause, SubnetHopResult, TrapCategory, Severity } from '../types.js';

const DEFAULT_BASE_URL = 'https://api.saygm.com/v1';
const DEFAULT_MODEL = 'gemma-4-31b-turbo-tee';

const VALID_CATEGORIES = new Set<TrapCategory>([
  'ai_training_rights',
  'derived_outputs_ownership',
  'unlimited_indemnity',
  'premature_ip_transfer',
  'predatory_payment_terms',
  'unilateral_termination_no_kill_fee',
  'auto_renewal_escalation',
  'asymmetric_liability_cap',
  'non_compete_overreach',
  'asymmetric_venue_arbitration',
]);

const VALID_SEVERITIES = new Set<Severity>(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']);

export interface Sn28ExtractOptions {
  contractText: string;
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/**
 * SN28 SayGM — Confidential Intel TDX Hardware TEE Trap Extractor.
 * Raw contract text goes ONLY to this adapter.
 */
export async function extractClausesWithSn28Tee(
  opts: Sn28ExtractOptions
): Promise<SubnetHopResult<{ model: string; clauses: ExtractedClause[]; tee_attested_class: boolean }>> {
  const start = Date.now();
  const checked_at = new Date().toISOString();
  const baseUrl = (opts.baseUrl || process.env.SAYGM_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '');
  const model = opts.model || process.env.SAYGM_MODEL || DEFAULT_MODEL;
  const endpoint = `${baseUrl}/chat/completions`;
  const apiKey = (opts.apiKey ?? process.env.SAYGM_API_KEY ?? '').trim();

  if (!apiKey) {
    return {
      subnet_id: 'SN28',
      subnet_name: 'SayGM (Intel TDX TEE)',
      role: 'Confidential TEE Trap Extractor (receives raw contract text inside hardware enclave)',
      execution_mode: 'NOT_CONFIGURED',
      endpoint,
      latency_ms: Date.now() - start,
      cost_usd: 0,
      privacy_scope: 'FULL_TEXT_TEE_ONLY',
      note: 'SAYGM_API_KEY not set (zero-card $1 free signup credit at saygm.com). No synthetic SN28 output emitted.',
      checked_at,
    };
  }

  const doFetch = opts.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 25000);

  const systemPrompt = [
    'You are a strict legal risk clause extractor running inside an Intel TDX confidential TEE.',
    'Analyze the contract text and output ONLY valid JSON matching: {"clauses":[{"clause_id":"C-01","trap_category":"<allowed>","severity":"CRITICAL|HIGH|MEDIUM|LOW","verbatim_quote":"<EXACT character-for-character substring from the contract>","legal_basis":"<short legal/regulatory reference>","plain_english_risk":"<concise risk explanation>"}]}',
    'Allowed trap_category values: ai_training_rights, derived_outputs_ownership, unlimited_indemnity, premature_ip_transfer, predatory_payment_terms, unilateral_termination_no_kill_fee, auto_renewal_escalation, asymmetric_liability_cap, non_compete_overreach, asymmetric_venue_arbitration.',
    'CRITICAL: verbatim_quote MUST be copied character-for-character from the input. Do NOT paraphrase.',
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
        temperature: 0,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: opts.contractText.slice(0, 24000) },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        subnet_id: 'SN28',
        subnet_name: 'SayGM (Intel TDX TEE)',
        role: 'Confidential TEE Trap Extractor',
        execution_mode: 'UPSTREAM_ERROR',
        endpoint,
        latency_ms: Date.now() - start,
        cost_usd: 0,
        privacy_scope: 'FULL_TEXT_TEE_ONLY',
        error: `HTTP ${res.status}`,
        checked_at,
      };
    }

    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
    };
    const content = payload.choices?.[0]?.message?.content ?? '';
    const jsonStr = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    const parsed = JSON.parse(jsonStr) as { clauses?: Array<Record<string, unknown>> };
    const clauses: ExtractedClause[] = (parsed.clauses ?? [])
      .filter((c) => typeof c.verbatim_quote === 'string' && VALID_CATEGORIES.has(c.trap_category as TrapCategory))
      .map((c, idx) => ({
        clause_id: typeof c.clause_id === 'string' ? c.clause_id : `C-${String(idx + 1).padStart(2, '0')}`,
        trap_category: c.trap_category as TrapCategory,
        severity: VALID_SEVERITIES.has(c.severity as Severity) ? (c.severity as Severity) : 'HIGH',
        verbatim_quote: String(c.verbatim_quote),
        legal_basis: typeof c.legal_basis === 'string' ? c.legal_basis : 'Commercial contract risk standard',
        plain_english_risk: typeof c.plain_english_risk === 'string' ? c.plain_english_risk : 'Flagged asymmetric clause.',
        source_engine: 'SN28_TEE',
      }));

    const promptTokens = payload.usage?.prompt_tokens ?? Math.ceil(opts.contractText.length / 4);
    const completionTokens = payload.usage?.completion_tokens ?? Math.ceil(content.length / 4);
    // SayGM TEE turbo estimated blended cost ~$0.15/M in + $0.30/M out
    const cost_usd = Number(((promptTokens * 0.00000015) + (completionTokens * 0.0000003)).toFixed(6));

    return {
      subnet_id: 'SN28',
      subnet_name: 'SayGM (Intel TDX TEE)',
      role: 'Confidential TEE Trap Extractor',
      execution_mode: 'LIVE_API_KEY',
      endpoint,
      latency_ms: Date.now() - start,
      cost_usd,
      privacy_scope: 'FULL_TEXT_TEE_ONLY',
      data: {
        model,
        clauses,
        tee_attested_class: model.toLowerCase().includes('-tee'),
      },
      checked_at,
    };
  } catch (err) {
    return {
      subnet_id: 'SN28',
      subnet_name: 'SayGM (Intel TDX TEE)',
      role: 'Confidential TEE Trap Extractor',
      execution_mode: 'UPSTREAM_ERROR',
      endpoint,
      latency_ms: Date.now() - start,
      cost_usd: 0,
      privacy_scope: 'FULL_TEXT_TEE_ONLY',
      error: err instanceof Error ? err.message : String(err),
      checked_at,
    };
  } finally {
    clearTimeout(timer);
  }
}
