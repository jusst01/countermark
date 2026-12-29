import type { AuditReceipt } from './types.js';

/**
 * Browser-safe canonical JSON serializer (RFC-8785 style, zero Node.js imports).
 */
export function canonicalJsonBrowser(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => (item === undefined ? 'null' : canonicalJsonBrowser(item))).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalJsonBrowser(obj[k])}`).join(',')}}`;
}

async function sha256HexBrowser(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export interface BrowserReceiptCheck {
  valid: boolean;
  canonical_hash_matches: boolean;
  expected_hash: string;
  recomputed_hash: string;
  document_hash_matches?: boolean;
  clause_checks: Array<{ clause_id: string; offset_ok: boolean; slice_hash_ok: boolean }>;
  errors: string[];
}

export async function verifyReceiptInBrowser(
  receipt: AuditReceipt,
  sourceText?: string
): Promise<BrowserReceiptCheck> {
  const errors: string[] = [];
  const { canonical_sha256, ...rest } = receipt;
  const recomputed_hash = await sha256HexBrowser(canonicalJsonBrowser(rest));
  const canonical_hash_matches = recomputed_hash === canonical_sha256;
  if (!canonical_hash_matches) {
    errors.push('Canonical SHA-256 mismatch — receipt payload was modified.');
  }

  let document_hash_matches: boolean | undefined;
  const clause_checks: BrowserReceiptCheck['clause_checks'] = [];

  if (typeof sourceText === 'string' && sourceText.length > 0) {
    const docHash = await sha256HexBrowser(sourceText);
    document_hash_matches = docHash === receipt.document_sha256;
    if (!document_hash_matches) {
      errors.push('Document SHA-256 mismatch — text does not match the audited document.');
    }

    for (const c of receipt.verified_clauses) {
      const offset_ok = c.char_start >= 0 && c.char_end <= sourceText.length && c.char_end > c.char_start;
      const slice = offset_ok ? sourceText.slice(c.char_start, c.char_end) : '';
      const sliceHash = await sha256HexBrowser(slice);
      const slice_hash_ok = offset_ok && sliceHash === c.sha256_slice;
      if (!slice_hash_ok) {
        errors.push(`Clause ${c.clause_id} slice hash mismatch at chars ${c.char_start}-${c.char_end}.`);
      }
      clause_checks.push({ clause_id: c.clause_id, offset_ok, slice_hash_ok });
    }
  }

  return {
    valid: errors.length === 0,
    canonical_hash_matches,
    expected_hash: canonical_sha256,
    recomputed_hash,
    document_hash_matches,
    clause_checks,
    errors,
  };
}

export type * from './types.js';
