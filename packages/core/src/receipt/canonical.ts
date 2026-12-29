import { createHash } from 'node:crypto';
import type { AuditReceipt } from '../types.js';

/**
 * Deterministic RFC-8785 (JCS-style) canonical JSON serializer:
 * sorts object keys recursively by UTF-16 code unit order, no extra whitespace.
 */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => (item === undefined ? 'null' : canonicalJson(item))).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`).join(',')}}`;
}

export function sha256Hex(input: string | Buffer): string {
  return createHash('sha256').update(input).digest('hex');
}

export function computeReceiptHash(receipt: Omit<AuditReceipt, 'canonical_sha256'>): string {
  return sha256Hex(canonicalJson(receipt));
}

export interface ReceiptVerificationResult {
  valid: boolean;
  canonical_hash_matches: boolean;
  expected_hash: string;
  recomputed_hash: string;
  document_hash_matches?: boolean;
  verified_clause_checks: Array<{
    clause_id: string;
    offset_ok: boolean;
    slice_hash_ok: boolean;
  }>;
  errors: string[];
}

/**
 * Offline cryptographic + verbatim offset verifier for any Countermark receipt.
 */
export function verifyAuditReceipt(
  receipt: AuditReceipt,
  sourceText?: string
): ReceiptVerificationResult {
  const errors: string[] = [];
  const { canonical_sha256, ...rest } = receipt;
  const recomputed_hash = computeReceiptHash(rest);
  const canonical_hash_matches = recomputed_hash === canonical_sha256;
  if (!canonical_hash_matches) {
    errors.push(`Canonical SHA-256 mismatch (expected ${canonical_sha256}, got ${recomputed_hash}).`);
  }

  let document_hash_matches: boolean | undefined;
  const verified_clause_checks: ReceiptVerificationResult['verified_clause_checks'] = [];

  if (typeof sourceText === 'string') {
    const docHash = sha256Hex(Buffer.from(sourceText, 'utf8'));
    document_hash_matches = docHash === receipt.document_sha256;
    if (!document_hash_matches) {
      errors.push(`Document SHA-256 mismatch (expected ${receipt.document_sha256}, got ${docHash}).`);
    }

    for (const c of receipt.verified_clauses) {
      const inRange = c.char_start >= 0 && c.char_end <= sourceText.length && c.char_end > c.char_start;
      const slice = inRange ? sourceText.slice(c.char_start, c.char_end) : '';
      const sliceHash = sha256Hex(Buffer.from(slice, 'utf8'));
      const slice_hash_ok = inRange && sliceHash === c.sha256_slice;
      if (!slice_hash_ok) {
        errors.push(`Clause ${c.clause_id} slice hash mismatch at offsets ${c.char_start}-${c.char_end}.`);
      }
      verified_clause_checks.push({
        clause_id: c.clause_id,
        offset_ok: inRange,
        slice_hash_ok,
      });
    }
  }

  return {
    valid: errors.length === 0,
    canonical_hash_matches,
    expected_hash: canonical_sha256,
    recomputed_hash,
    document_hash_matches,
    verified_clause_checks,
    errors,
  };
}
