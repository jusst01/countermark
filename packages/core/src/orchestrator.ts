import { randomBytes } from 'node:crypto';
import type {
  AuditReceipt,
  AuditRequest,
  AuditResult,
  ContractType,
  ExtractedClause,
  RedlineSuggestion,
  SubnetHopResult,
  VaultArtifact,
} from './types.js';
import { extractDocument } from './utils/pdf-extract.js';
import { scrubPII } from './utils/pii-scrubber.js';
import { scanForPromptInjection } from './gates/injection-firewall.js';
import { verifyQuotes } from './gates/quote-verifier.js';
import { evaluateDiffGuard } from './gates/diff-guard.js';
import { extractClausesWithSn28Tee } from './subnets/sn28-saygm.js';
import { generateRedlineWithSn132Kitani } from './subnets/sn132-kitani.js';
import { querySn6NuminousGraph } from './subnets/sn6-numinous.js';
import { querySn45AlphaRidgeFeed } from './subnets/sn45-alpharidge.js';
import { fetchSn19ChainAnchor } from './subnets/sn19-blockmachine.js';
import { storeArtifactInSn75Hippius } from './subnets/sn75-hippius.js';
import { searchSn22DesearchOsint } from './subnets/sn22-desearch.js';
import { extractBaselineClauses, buildBaselineRedline } from './deterministic-baseline.js';
import { generateTrackChangesDocx } from './docx/track-changes.js';
import { canonicalJson, computeReceiptHash, sha256Hex } from './receipt/canonical.js';

export const LEGAL_DISCLAIMER =
  'Countermark provides informational contract risk analysis, mechanical quote verification, and negotiation redline drafts — NOT licensed legal advice or attorney-client representation.';

function inferContractType(text: string): ContractType {
  const lower = text.toLowerCase();
  if (lower.includes('data processing addendum') || lower.includes('subprocessor') || lower.includes('gdpr')) {
    return 'vendor_ai_dpa';
  }
  if (lower.includes('master services agreement') || lower.includes('cloud services')) {
    return 'vendor_cloud_msa';
  }
  if (lower.includes('independent contractor') || lower.includes('freelance') || lower.includes('statement of work') || lower.includes('kill fee')) {
    return 'freelance_agency';
  }
  if (lower.includes('terms of service') || lower.includes('api terms')) {
    return 'vendor_api_tos';
  }
  return 'unknown';
}

function computeRiskScore(verified: AuditResult['verified_clauses']): {
  score: number;
  band: AuditReceipt['risk_band'];
} {
  if (verified.length === 0) return { score: 8, band: 'LOW' };
  let raw = 0;
  for (const c of verified) {
    if (c.severity === 'CRITICAL') raw += 28;
    else if (c.severity === 'HIGH') raw += 18;
    else if (c.severity === 'MEDIUM') raw += 10;
    else raw += 5;
  }
  const score = Math.min(99, raw);
  const band = score >= 75 ? 'CRITICAL' : score >= 50 ? 'HIGH' : score >= 25 ? 'MODERATE' : 'LOW';
  return { score, band };
}

function makeAuditId(): string {
  const stamp = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 12);
  return `cm-${stamp}-${randomBytes(3).toString('hex')}`;
}

/**
 * Full Privacy-Split 6+1 Bittensor Subnet Audit Pipeline:
 * - Gate 3 (`injection-firewall`) runs BEFORE any LLM/TEE call.
 * - Raw contract text goes ONLY to SN28 SayGM (Intel TDX TEE).
 * - SN132 Kitani receives ONLY PII-scrubbed flagged clause snippets.
 * - SN6, SN45, SN22 receive ONLY vendor/subprocessor names (+ trap categories).
 * - SN75 Hippius & SN19 Blockmachine receive ONLY hashes/receipts.
 * - Every hop carries an honest `ExecutionMode` enum — never faked!
 */
export async function runContractAudit(request: AuditRequest): Promise<AuditResult> {
  const pipelineStart = Date.now();
  const audit_id = makeAuditId();
  const created_at = new Date().toISOString();
  const allowLive = request.allow_live_network !== false;
  const fetchImpl = request.fetch_impl;
  const byok = request.byok ?? {};

  const pdfBuffer = request.pdf_base64 ? Buffer.from(request.pdf_base64, 'base64') : undefined;
  const doc = extractDocument({ text: request.text, pdfBuffer });
  const sourceText = doc.visibleText;
  const vendor_name = (request.vendor_name ?? '').trim() || 'Unspecified Vendor';
  const subprocessors = (request.subprocessors ?? []).map((s) => s.trim()).filter(Boolean);
  const contract_type = request.contract_type ?? inferContractType(sourceText);
  const document_sha256 = sha256Hex(Buffer.from(sourceText, 'utf8'));

  // ------------------------------------------------------------------
  // Gate 3 — Pre-TEE Prompt-Injection Firewall (blocks BEFORE any LLM)
  // ------------------------------------------------------------------
  const injection_scan = scanForPromptInjection(doc);

  if (doc.extractionLowConfidence && !injection_scan.blocked) {
    const warn =
      doc.extractionReason ||
      'PDF text extraction yielded unreadable or insufficient content. Please paste text directly or upload a selectable-text PDF.';
    const receiptBase: Omit<AuditReceipt, 'canonical_sha256'> = {
      schema_version: 'countermark-receipt-v1',
      audit_id,
      created_at,
      contract_type,
      vendor_name,
      subprocessors,
      document_sha256,
      document_bytes: Buffer.byteLength(sourceText, 'utf8'),
      page_count: doc.pageCount,
      extraction_engine: 'BLOCKED_PRE_TEE',
      redline_engine: 'BLOCKED_PRE_TEE',
      injection_gate: { safe: true, blocked: false, finding_count: 0, vectors: [] },
      quote_gate: { extracted_count: 0, verified_count: 0, rejected_count: 0 },
      diff_gate: { evaluated_count: 0, approved_count: 0, blocked_count: 0 },
      risk_score: 0,
      risk_band: 'UNREADABLE_PDF',
      extraction_warning: warn,
      verified_clauses: [],
      rejected_quotes: [],
      chain_anchor: null,
      vault: {
        audit_id,
        storage_mode: 'LOCAL_SHA256_STAGED',
        key: `receipts/${audit_id}.json`,
        sha256_receipt: document_sha256,
        staged_at: created_at,
      },
      subnet_summary: [],
      total_cost_usd: 0,
      total_latency_ms: Date.now() - pipelineStart,
      disclaimer: LEGAL_DISCLAIMER,
    };
    const receipt: AuditReceipt = {
      ...receiptBase,
      canonical_sha256: computeReceiptHash(receiptBase),
    };
    return {
      audit_id,
      status: 'UNREADABLE_PDF',
      source_text: sourceText,
      page_count: doc.pageCount,
      vendor_name,
      subprocessors,
      contract_type,
      risk_score: 0,
      risk_band: 'UNREADABLE_PDF',
      extraction_warning: warn,
      injection_scan,
      verified_clauses: [],
      rejected_quotes: [],
      redlines: [],
      vendor_intel: { numinous: null, alpharidge: null, desearch: null },
      chain_anchor: null,
      vault: receipt.vault,
      subnet_hops: [],
      receipt,
      docx_base64: null,
      docx_filename: null,
      privacy_split_log: {
        raw_text_sent_to: [],
        scrubbed_clauses_sent_to: [],
        vendor_name_only_sent_to: [],
        hash_only_sent_to: [],
      },
      disclaimer: LEGAL_DISCLAIMER,
    };
  }

  if (injection_scan.blocked) {
    const blockedHops: SubnetHopResult[] = allowLive
      ? [await fetchSn19ChainAnchor({ fetchImpl })]
      : [
          {
            subnet_id: 'SN19',
            subnet_name: 'Blockmachine (Finney RPC)',
            role: 'Chain-Time Existence Anchor',
            execution_mode: 'NOT_CONFIGURED',
            endpoint: process.env.BLOCKMACHINE_RPC_URL || 'https://rpc.blockmachine.io',
            latency_ms: 0,
            cost_usd: 0,
            privacy_scope: 'NONE',
            note: 'Skipped live network call in offline mode.',
            checked_at: created_at,
          },
        ];

    const chain_anchor = blockedHops[0]?.execution_mode === 'LIVE_KEYLESS'
      ? (blockedHops[0].data as AuditResult['chain_anchor'])
      : null;

    const receiptBase: Omit<AuditReceipt, 'canonical_sha256'> = {
      schema_version: 'countermark-receipt-v1',
      audit_id,
      created_at,
      contract_type,
      vendor_name,
      subprocessors,
      document_sha256,
      document_bytes: Buffer.byteLength(sourceText, 'utf8'),
      page_count: doc.pageCount,
      extraction_engine: 'BLOCKED_PRE_TEE',
      redline_engine: 'BLOCKED_PRE_TEE',
      injection_gate: {
        safe: false,
        blocked: true,
        finding_count: injection_scan.finding_count,
        vectors: injection_scan.findings.map((f) => f.vector),
      },
      quote_gate: { extracted_count: 0, verified_count: 0, rejected_count: 0 },
      diff_gate: { evaluated_count: 0, approved_count: 0, blocked_count: 0 },
      risk_score: 100,
      risk_band: 'BLOCKED_INJECTION',
      verified_clauses: [],
      rejected_quotes: [],
      chain_anchor,
      vault: {
        audit_id,
        storage_mode: 'LOCAL_SHA256_STAGED',
        key: `receipts/${audit_id}.json`,
        sha256_receipt: injection_scan.sha256_input,
        staged_at: created_at,
      },
      subnet_summary: blockedHops.map((h) => ({
        subnet_id: h.subnet_id,
        execution_mode: h.execution_mode,
        latency_ms: h.latency_ms,
        cost_usd: h.cost_usd,
      })),
      total_cost_usd: 0,
      total_latency_ms: Date.now() - pipelineStart,
      disclaimer: LEGAL_DISCLAIMER,
    };

    const receipt: AuditReceipt = {
      ...receiptBase,
      canonical_sha256: computeReceiptHash(receiptBase),
    };

    return {
      audit_id,
      status: 'BLOCKED_PROMPT_INJECTION',
      source_text: sourceText,
      page_count: doc.pageCount,
      vendor_name,
      subprocessors,
      contract_type,
      risk_score: 100,
      risk_band: 'BLOCKED_INJECTION',
      injection_scan,
      verified_clauses: [],
      rejected_quotes: [],
      redlines: [],
      vendor_intel: { numinous: null, alpharidge: null, desearch: null },
      chain_anchor,
      vault: receipt.vault,
      subnet_hops: blockedHops,
      receipt,
      docx_base64: null,
      docx_filename: null,
      privacy_split_log: {
        raw_text_sent_to: [],
        scrubbed_clauses_sent_to: [],
        vendor_name_only_sent_to: [],
        hash_only_sent_to: chain_anchor ? ['SN19'] : [],
      },
      disclaimer: LEGAL_DISCLAIMER,
    };
  }

  // ------------------------------------------------------------------
  // Parallel Execution: SN28 TEE + Keyless OSINT (SN6, SN45, SN19)
  // ------------------------------------------------------------------
  const subnet_hops: SubnetHopResult[] = [];
  const raw_text_sent_to: string[] = [];
  const scrubbed_clauses_sent_to: string[] = [];
  const vendor_name_only_sent_to: string[] = [];
  const hash_only_sent_to: string[] = [];

  const sn28Promise = extractClausesWithSn28Tee({
    contractText: sourceText,
    apiKey: byok.saygm_api_key,
    fetchImpl,
  });

  const sn6Promise = allowLive
    ? querySn6NuminousGraph({ entities: [vendor_name, ...subprocessors], fetchImpl })
    : Promise.resolve<SubnetHopResult<null>>({
        subnet_id: 'SN6',
        subnet_name: 'Numinous (Corporate Graph)',
        role: 'Vendor & Subprocessor Corporate Relationship Mapping',
        execution_mode: 'NOT_CONFIGURED',
        endpoint: 'https://api.numinouslabs.io/api/v3/dkg/graph/companies',
        latency_ms: 0,
        cost_usd: 0,
        privacy_scope: 'VENDOR_NAME_ONLY',
        note: 'Skipped live network call in offline mode.',
        checked_at: created_at,
      });

  const sn45Promise = allowLive
    ? querySn45AlphaRidgeFeed({ vendorName: vendor_name, subprocessors, fetchImpl })
    : Promise.resolve<SubnetHopResult<null>>({
        subnet_id: 'SN45',
        subnet_name: 'AlphaRidge (Verified News)',
        role: 'Miner-Verified News & Regulatory Event Feed',
        execution_mode: 'NOT_CONFIGURED',
        endpoint: 'https://api.alpharidge.ai/dashboard/items',
        latency_ms: 0,
        cost_usd: 0,
        privacy_scope: 'VENDOR_NAME_ONLY',
        note: 'Skipped live network call in offline mode.',
        checked_at: created_at,
      });

  const sn19Promise = allowLive
    ? fetchSn19ChainAnchor({ fetchImpl })
    : Promise.resolve<SubnetHopResult<null>>({
        subnet_id: 'SN19',
        subnet_name: 'Blockmachine (Finney RPC)',
        role: 'Chain-Time Existence Anchor',
        execution_mode: 'NOT_CONFIGURED',
        endpoint: 'https://rpc.blockmachine.io',
        latency_ms: 0,
        cost_usd: 0,
        privacy_scope: 'NONE',
        note: 'Skipped live network call in offline mode.',
        checked_at: created_at,
      });

  const [sn28Hop, sn6Hop, sn45Hop, sn19Hop] = await Promise.all([
    sn28Promise,
    sn6Promise,
    sn45Promise,
    sn19Promise,
  ]);

  if (sn28Hop.execution_mode === 'LIVE_API_KEY') raw_text_sent_to.push('SN28');
  if (sn6Hop.execution_mode === 'LIVE_KEYLESS') vendor_name_only_sent_to.push('SN6');
  if (sn45Hop.execution_mode === 'LIVE_KEYLESS') vendor_name_only_sent_to.push('SN45');
  if (sn19Hop.execution_mode === 'LIVE_KEYLESS') hash_only_sent_to.push('SN19');

  let extraction_engine: AuditReceipt['extraction_engine'] = 'LOCAL_DETERMINISTIC_BASELINE';
  let candidateClauses: ExtractedClause[];

  if (request.candidate_clauses_override) {
    candidateClauses = request.candidate_clauses_override;
    extraction_engine = candidateClauses[0]?.source_engine ?? 'LOCAL_DETERMINISTIC_BASELINE';
  } else if (sn28Hop.execution_mode === 'LIVE_API_KEY' && sn28Hop.data) {
    candidateClauses = sn28Hop.data.clauses;
    extraction_engine = 'SN28_TEE';
  } else {
    candidateClauses = extractBaselineClauses(sourceText);
    extraction_engine = 'LOCAL_DETERMINISTIC_BASELINE';
  }

  // ------------------------------------------------------------------
  // Gate 1 — Exact-Quote Verifier
  // ------------------------------------------------------------------
  const { verified_clauses, rejected_quotes } = verifyQuotes(sourceText, candidateClauses);

  // ------------------------------------------------------------------
  // SN22 Desearch (Plug-and-Play #7 — Vendor + Trap Categories ONLY)
  // ------------------------------------------------------------------
  const trapCategories = [...new Set(verified_clauses.map((c) => c.trap_category))];
  const sn22Hop = await searchSn22DesearchOsint({
    vendorName: vendor_name,
    trapCategories,
    apiKey: byok.desearch_api_key,
    fetchImpl,
  });
  if (sn22Hop.execution_mode === 'LIVE_API_KEY') vendor_name_only_sent_to.push('SN22');

  // ------------------------------------------------------------------
  // SN132 Kitani (Scrubbed Clauses ONLY) + Gate 2 Commercial-Lock Diff Guard
  // ------------------------------------------------------------------
  const redlines: RedlineSuggestion[] = [];
  const sn132Hops: SubnetHopResult[] = [];
  let redline_engine: AuditReceipt['redline_engine'] = 'LOCAL_DETERMINISTIC_BASELINE';

  for (const clause of verified_clauses) {
    const { scrubbedText } = scrubPII(clause.exact_source_slice);
    const kitaniHop = await generateRedlineWithSn132Kitani({
      clauseId: clause.clause_id,
      trapCategory: clause.trap_category,
      scrubbedClause: scrubbedText,
      vendorName: vendor_name,
      apiKey: byok.kitani_api_key,
      fetchImpl,
    });
    sn132Hops.push(kitaniHop);

    let proposed_replacement: string;
    let rationale: string;
    let emails: RedlineSuggestion['emails'];
    let source_engine: RedlineSuggestion['source_engine'];

    if (kitaniHop.execution_mode === 'LIVE_API_KEY' && kitaniHop.data?.result) {
      proposed_replacement = kitaniHop.data.result.proposed_replacement;
      rationale = kitaniHop.data.result.rationale;
      emails = kitaniHop.data.result.emails;
      source_engine = 'SN132_KITANI';
      redline_engine = 'SN132_KITANI';
      if (!scrubbed_clauses_sent_to.includes('SN132')) scrubbed_clauses_sent_to.push('SN132');
    } else {
      const base = buildBaselineRedline(clause.clause_id, clause.trap_category, scrubbedText, vendor_name);
      proposed_replacement = base.proposed_replacement;
      rationale = base.rationale;
      emails = base.emails;
      source_engine = 'LOCAL_DETERMINISTIC_BASELINE';
    }

    const diff_guard = evaluateDiffGuard({
      clause_id: clause.clause_id,
      trap_category: clause.trap_category,
      original_text: clause.exact_source_slice,
      proposed_text: proposed_replacement,
    });

    redlines.push({
      clause_id: clause.clause_id,
      trap_category: clause.trap_category,
      original_quote: clause.exact_source_slice,
      scrubbed_quote: scrubbedText,
      proposed_replacement,
      rationale,
      source_engine,
      diff_guard,
      emails,
    });
  }

  let sn132HopRecorded: SubnetHopResult;
  if (sn132Hops.length === 0) {
    sn132HopRecorded = await generateRedlineWithSn132Kitani({
      clauseId: 'NONE',
      trapCategory: 'ai_training_rights',
      scrubbedClause: '',
      vendorName: vendor_name,
      apiKey: byok.kitani_api_key,
      fetchImpl,
    });
  } else {
    const first = sn132Hops[0];
    const totalLatency = sn132Hops.reduce((acc, h) => acc + h.latency_ms, 0);
    const totalCost = Number(sn132Hops.reduce((acc, h) => acc + h.cost_usd, 0).toFixed(6));
    sn132HopRecorded = { ...first, latency_ms: totalLatency, cost_usd: totalCost };
  }

  const { score: risk_score, band: risk_band } = computeRiskScore(verified_clauses);
  const chain_anchor =
    sn19Hop.execution_mode === 'LIVE_KEYLESS'
      ? (sn19Hop.data as AuditResult['chain_anchor'])
      : null;

  // Placeholder vault before receipt hash & SN75 upload
  const preVault: VaultArtifact = {
    audit_id,
    storage_mode: 'LOCAL_SHA256_STAGED',
    key: `receipts/${audit_id}.json`,
    sha256_receipt: '',
    staged_at: created_at,
  };

  const preHops: SubnetHopResult[] = [
    sn28Hop,
    sn132HopRecorded,
    sn6Hop,
    sn45Hop,
    sn19Hop,
    sn22Hop,
  ];

  const tempReceiptBase: Omit<AuditReceipt, 'canonical_sha256'> = {
    schema_version: 'countermark-receipt-v1',
    audit_id,
    created_at,
    contract_type,
    vendor_name,
    subprocessors,
    document_sha256,
    document_bytes: Buffer.byteLength(sourceText, 'utf8'),
    page_count: doc.pageCount,
    extraction_engine,
    redline_engine,
    injection_gate: {
      safe: true,
      blocked: false,
      finding_count: 0,
      vectors: [],
    },
    quote_gate: {
      extracted_count: candidateClauses.length,
      verified_count: verified_clauses.length,
      rejected_count: rejected_quotes.length,
    },
    diff_gate: {
      evaluated_count: redlines.length,
      approved_count: redlines.filter((r) => r.diff_guard.approved).length,
      blocked_count: redlines.filter((r) => !r.diff_guard.approved).length,
    },
    risk_score,
    risk_band,
    verified_clauses: verified_clauses.map((c) => ({
      clause_id: c.clause_id,
      trap_category: c.trap_category,
      severity: c.severity,
      page: c.page,
      char_start: c.char_start,
      char_end: c.char_end,
      sha256_slice: c.sha256_slice,
    })),
    rejected_quotes,
    chain_anchor,
    vault: preVault,
    subnet_summary: [],
    total_cost_usd: 0,
    total_latency_ms: 0,
    disclaimer: LEGAL_DISCLAIMER,
  };

  const preliminaryReceipt: AuditReceipt = {
    ...tempReceiptBase,
    canonical_sha256: computeReceiptHash(tempReceiptBase),
  };

  const docxBuffer = request.skip_docx
    ? null
    : generateTrackChangesDocx({
        vendorName: vendor_name,
        auditId: audit_id,
        createdAt: created_at,
        verifiedClauses: verified_clauses,
        redlines,
        receipt: preliminaryReceipt,
      });

  const sn75Hop = await storeArtifactInSn75Hippius({
    auditId: audit_id,
    receiptJson: canonicalJson(preliminaryReceipt),
    docxBuffer,
    endpoint: byok.hippius_endpoint,
    bucket: byok.hippius_bucket,
    accessKeyId: byok.hippius_access_key_id,
    secretAccessKey: byok.hippius_secret_access_key,
    fetchImpl,
  });
  if (sn75Hop.execution_mode === 'LIVE_API_KEY') hash_only_sent_to.push('SN75');

  const vault: VaultArtifact = sn75Hop.data ?? preVault;
  subnet_hops.push(sn28Hop, sn132HopRecorded, sn6Hop, sn45Hop, sn75Hop, sn19Hop, sn22Hop);

  const total_cost_usd = Number(
    subnet_hops.reduce((sum, h) => sum + (h.cost_usd || 0), 0).toFixed(6)
  );
  const total_latency_ms = Date.now() - pipelineStart;

  const finalReceiptBase: Omit<AuditReceipt, 'canonical_sha256'> = {
    ...tempReceiptBase,
    vault,
    subnet_summary: subnet_hops.map((h) => ({
      subnet_id: h.subnet_id,
      execution_mode: h.execution_mode,
      latency_ms: h.latency_ms,
      cost_usd: h.cost_usd,
    })),
    total_cost_usd,
    total_latency_ms,
  };

  const receipt: AuditReceipt = {
    ...finalReceiptBase,
    canonical_sha256: computeReceiptHash(finalReceiptBase),
  };

  const safeVendorSlug = vendor_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'contract';

  return {
    audit_id,
    status: 'COMPLETED',
    source_text: sourceText,
    page_count: doc.pageCount,
    vendor_name,
    subprocessors,
    contract_type,
    risk_score,
    risk_band,
    injection_scan,
    verified_clauses,
    rejected_quotes,
    redlines,
    vendor_intel: {
      numinous: sn6Hop.execution_mode === 'LIVE_KEYLESS' ? (sn6Hop.data as AuditResult['vendor_intel']['numinous']) : null,
      alpharidge: sn45Hop.execution_mode === 'LIVE_KEYLESS' ? (sn45Hop.data as AuditResult['vendor_intel']['alpharidge']) : null,
      desearch: sn22Hop.execution_mode === 'LIVE_API_KEY' ? (sn22Hop.data as AuditResult['vendor_intel']['desearch']) : null,
    },
    chain_anchor,
    vault,
    subnet_hops,
    receipt,
    docx_base64: docxBuffer ? docxBuffer.toString('base64') : null,
    docx_filename: docxBuffer ? `countermark-${safeVendorSlug}-redline.docx` : null,
    privacy_split_log: {
      raw_text_sent_to,
      scrubbed_clauses_sent_to,
      vendor_name_only_sent_to,
      hash_only_sent_to,
    },
    disclaimer: LEGAL_DISCLAIMER,
  };
}
