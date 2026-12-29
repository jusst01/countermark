import { describe, expect, it } from 'vitest';
import { verifyQuotes } from '../src/gates/quote-verifier.js';
import type { ExtractedClause } from '../src/types.js';

const BASE_CLAUSE: Omit<ExtractedClause, 'verbatim_quote'> = {
  clause_id: 'C-01',
  trap_category: 'ai_training_rights',
  severity: 'CRITICAL',
  legal_basis: 'Enterprise AI DPA',
  plain_english_risk: 'Vendor trains models on customer data.',
  source_engine: 'SN28_TEE',
};

describe('Gate 1 — Exact-Quote Verifier', () => {
  const sample =
    'Page 1 header.\nVendor may use Customer Data to train our AI models indefinitely.\fPage 2 header.\nPayment is due Net 90 days after receipt of funds from Client customer.';

  it('verifies exact literal substring with accurate offsets and page 1', () => {
    const quote = 'Vendor may use Customer Data to train our AI models indefinitely.';
    const out = verifyQuotes(sample, [{ ...BASE_CLAUSE, verbatim_quote: quote }]);
    expect(out.verified_clauses).toHaveLength(1);
    expect(out.rejected_quotes).toHaveLength(0);
    const v = out.verified_clauses[0];
    expect(v.verified).toBe(true);
    expect(v.page).toBe(1);
    expect(v.normalized_match).toBe(false);
    expect(sample.slice(v.char_start, v.char_end)).toBe(quote);
    expect(v.sha256_slice).toHaveLength(64);
  });

  it('computes page 2 correctly across form-feed boundary', () => {
    const quote = 'Payment is due Net 90 days after receipt of funds from Client customer.';
    const out = verifyQuotes(sample, [
      { ...BASE_CLAUSE, clause_id: 'C-02', trap_category: 'predatory_payment_terms', verbatim_quote: quote },
    ]);
    expect(out.verified_clauses[0].page).toBe(2);
  });

  it('matches whitespace-normalized quotes back to exact original offsets', () => {
    const multiLine = 'Vendor may   use\nCustomer Data\tto train our AI models.';
    const out = verifyQuotes(multiLine, [
      { ...BASE_CLAUSE, verbatim_quote: 'Vendor may use Customer Data to train our AI models.' },
    ]);
    expect(out.verified_clauses).toHaveLength(1);
    expect(out.verified_clauses[0].normalized_match).toBe(true);
    expect(out.verified_clauses[0].exact_source_slice).toBe(multiLine);
  });

  it('rejects completely hallucinated quotes into rejected_quotes[]', () => {
    const out = verifyQuotes(sample, [
      { ...BASE_CLAUSE, verbatim_quote: 'Company X reserves the irrevocable option to liquidate all assets in Bermuda.' },
    ]);
    expect(out.verified_clauses).toHaveLength(0);
    expect(out.rejected_quotes).toHaveLength(1);
    expect(out.rejected_quotes[0].reason).toBe('NOT_FOUND_IN_SOURCE');
  });

  it('rejects subtle paraphrased quotes as PARAPHRASED_MISMATCH', () => {
    const out = verifyQuotes(sample, [
      { ...BASE_CLAUSE, verbatim_quote: 'Vendor can use Customer Data for training AI models forever.' },
    ]);
    expect(out.verified_clauses).toHaveLength(0);
    expect(out.rejected_quotes).toHaveLength(1);
    expect(out.rejected_quotes[0].reason).toBe('PARAPHRASED_MISMATCH');
  });

  it('rejects empty quotes cleanly', () => {
    const out = verifyQuotes(sample, [{ ...BASE_CLAUSE, verbatim_quote: '   ' }]);
    expect(out.rejected_quotes).toHaveLength(1);
    expect(out.rejected_quotes[0].reason).toBe('EMPTY_QUOTE');
  });

  it('mixes valid and hallucinated clauses keeping only verified ones', () => {
    const out = verifyQuotes(sample, [
      { ...BASE_CLAUSE, clause_id: 'C-01', verbatim_quote: 'Vendor may use Customer Data to train our AI models indefinitely.' },
      { ...BASE_CLAUSE, clause_id: 'C-02', verbatim_quote: 'Invented clause that does not exist anywhere in document.' },
    ]);
    expect(out.verified_clauses.map((c) => c.clause_id)).toEqual(['C-01']);
    expect(out.rejected_quotes.map((c) => c.clause_id)).toEqual(['C-02']);
  });
});
