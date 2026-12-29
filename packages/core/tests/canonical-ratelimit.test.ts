import { describe, expect, it } from 'vitest';
import { canonicalJson, computeReceiptHash, verifyAuditReceipt } from '../src/receipt/canonical.js';
import { DailyRateLimiter } from '../src/ratelimit/daily-cap.js';
import { runContractAudit } from '../src/orchestrator.js';

describe('RFC-8785 Canonical Receipts & HMAC-IP Rate Limiter', () => {
  it('canonicalJson produces identical output regardless of key order', () => {
    const a = { z: 1, a: { d: 2, b: [3, { y: 1, x: 2 }] } };
    const b = { a: { b: [3, { x: 2, y: 1 }], d: 2 }, z: 1 };
    expect(canonicalJson(a)).toBe(canonicalJson(b));
  });

  it('verifyAuditReceipt passes untampered receipt and detects single-char tampering', async () => {
    const text = 'Master Services Agreement. Customer grants Vendor a perpetual, irrevocable, royalty-free license to Customer Data to train our AI models.';
    const audit = await runContractAudit({ text, vendor_name: 'VendorA', allow_live_network: false });
    const ok = verifyAuditReceipt(audit.receipt, text);
    expect(ok.valid).toBe(true);
    expect(ok.canonical_hash_matches).toBe(true);
    expect(ok.document_hash_matches).toBe(true);
    expect(ok.verified_clause_checks.every((c) => c.offset_ok && c.slice_hash_ok)).toBe(true);

    const tampered = { ...audit.receipt, risk_score: 0 };
    const bad = verifyAuditReceipt(tampered, text);
    expect(bad.valid).toBe(false);
    expect(bad.canonical_hash_matches).toBe(false);

    const wrongDoc = verifyAuditReceipt(audit.receipt, text + ' altered');
    expect(wrongDoc.valid).toBe(false);
    expect(wrongDoc.document_hash_matches).toBe(false);
  });

  it('computeReceiptHash is deterministic', () => {
    const base = {
      schema_version: 'countermark-receipt-v1' as const,
      audit_id: 'cm-1',
      created_at: '2026-12-29T00:00:00.000Z',
      contract_type: 'vendor_ai_dpa' as const,
      vendor_name: 'V',
      subprocessors: [],
      document_sha256: 'abc',
      document_bytes: 10,
      page_count: 1,
      extraction_engine: 'LOCAL_DETERMINISTIC_BASELINE' as const,
      redline_engine: 'LOCAL_DETERMINISTIC_BASELINE' as const,
      injection_gate: { safe: true, blocked: false, finding_count: 0, vectors: [] },
      quote_gate: { extracted_count: 0, verified_count: 0, rejected_count: 0 },
      diff_gate: { evaluated_count: 0, approved_count: 0, blocked_count: 0 },
      risk_score: 8,
      risk_band: 'LOW' as const,
      verified_clauses: [],
      rejected_quotes: [],
      chain_anchor: null,
      vault: { audit_id: 'cm-1', storage_mode: 'LOCAL_SHA256_STAGED' as const, key: 'k', sha256_receipt: 'h', staged_at: '2026-12-29T00:00:00.000Z' },
      subnet_summary: [],
      total_cost_usd: 0,
      total_latency_ms: 1,
      disclaimer: 'd',
    };
    expect(computeReceiptHash(base)).toBe(computeReceiptHash({ ...base }));
  });

  it('DailyRateLimiter enforces 5/IP/day and 30/global/day with HMAC-hashed IPs', () => {
    const lim = new DailyRateLimiter({ maxPerIpDay: 5, maxGlobalDay: 30, hmacSecret: 'sec-test' });
    const now = new Date('2026-12-29T05:00:00Z');
    for (let i = 0; i < 5; i += 1) {
      expect(lim.checkAndConsume({ ip: '1.2.3.4', now }).allowed).toBe(true);
    }
    const blockedIp = lim.checkAndConsume({ ip: '1.2.3.4', now });
    expect(blockedIp.allowed).toBe(false);
    expect(blockedIp.reason).toBe('IP_DAILY_CAP_EXCEEDED');

    // BYOK bypasses cap
    const byok = lim.checkAndConsume({ ip: '1.2.3.4', hasByokKeys: true, now });
    expect(byok.allowed).toBe(true);
    expect(byok.bypassed_via_byok).toBe(true);

    // Raw IP is hashed deterministically, never equal to raw
    expect(lim.hashIp('1.2.3.4')).not.toBe('1.2.3.4');
    expect(lim.hashIp('1.2.3.4')).toHaveLength(24);
  });

  it('DailyRateLimiter resets on new UTC day and enforces global cap', () => {
    const lim = new DailyRateLimiter({ maxPerIpDay: 5, maxGlobalDay: 6, hmacSecret: 'sec-2' });
    const day1 = new Date('2026-12-29T23:55:00Z');
    const day2 = new Date('2026-12-30T00:05:00Z');

    for (let i = 0; i < 4; i += 1) lim.checkAndConsume({ ip: '10.0.0.1', now: day1 });
    for (let i = 0; i < 2; i += 1) lim.checkAndConsume({ ip: '10.0.0.2', now: day1 });
    const blockedGlobal = lim.checkAndConsume({ ip: '10.0.0.3', now: day1 });
    expect(blockedGlobal.allowed).toBe(false);
    expect(blockedGlobal.reason).toBe('GLOBAL_DAILY_CAP_EXCEEDED');

    // Next UTC day resets cleanly
    expect(lim.checkAndConsume({ ip: '10.0.0.3', now: day2 }).allowed).toBe(true);
  });
});
