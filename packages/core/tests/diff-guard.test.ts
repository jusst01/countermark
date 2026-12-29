import { describe, expect, it } from 'vitest';
import { evaluateDiffGuard, extractCommercialInvariants } from '../src/gates/diff-guard.js';

describe('Gate 2 — Commercial-Lock Diff Guard', () => {
  it('extracts USD/EUR/GBP amounts, percentages, Net terms, dates, and legal parties', () => {
    const inv = extractCommercialInvariants(
      'Acme Cloud Inc. charges $12,500 USD and €4,000 plus 20% overage, payable Net 90 starting 2027-01-15 with Beta Studio LLC.'
    );
    expect(inv.currency_amounts.length).toBeGreaterThanOrEqual(2);
    expect(inv.percentages).toEqual(['20%']);
    expect(inv.payment_terms).toEqual(['Net 90']);
    expect(inv.dates).toEqual(['2027-01-15']);
    expect(inv.parties).toEqual(expect.arrayContaining(['Acme Cloud Inc.', 'Beta Studio LLC']));
  });

  it('approves redline when all commercial invariants stay unchanged', () => {
    const res = evaluateDiffGuard({
      clause_id: 'C-01',
      trap_category: 'ai_training_rights',
      original_text: 'Vendor may use Customer Data to train models for $5,000 monthly.',
      proposed_text: 'Vendor shall not use Customer Data to train models for $5,000 monthly.',
    });
    expect(res.approved).toBe(true);
    expect(res.status).toBe('APPROVED');
  });

  it('blocks silent USD fee mutation', () => {
    const res = evaluateDiffGuard({
      clause_id: 'C-02',
      trap_category: 'ai_training_rights',
      original_text: 'Monthly fee is $5,000 and Vendor may train AI models.',
      proposed_text: 'Monthly fee is $500 and Vendor shall not train AI models.',
    });
    expect(res.approved).toBe(false);
    expect(res.status).toBe('BLOCKED_COMMERCIAL_MUTATION');
    expect(res.added_unexpected).toContain('currency:$500');
  });

  it('blocks silent EUR currency mutation', () => {
    const res = evaluateDiffGuard({
      clause_id: 'C-03',
      trap_category: 'unlimited_indemnity',
      original_text: 'Indemnity applies without cap above €10,000.',
      proposed_text: 'Indemnity is capped at €1,000.',
    });
    expect(res.approved).toBe(false);
    expect(res.status).toBe('BLOCKED_COMMERCIAL_MUTATION');
  });

  it('blocks silent GBP currency removal', () => {
    const res = evaluateDiffGuard({
      clause_id: 'C-04',
      trap_category: 'premature_ip_transfer',
      original_text: 'Deliverables priced at £8,500 transfer upon creation.',
      proposed_text: 'Deliverables transfer solely upon full payment.',
    });
    expect(res.approved).toBe(false);
    expect(res.removed_unexpected).toContain('currency:£8,500');
  });

  it('blocks silent calendar date mutation', () => {
    const res = evaluateDiffGuard({
      clause_id: 'C-05',
      trap_category: 'non_compete_overreach',
      original_text: 'Effective 2027-01-01 Contractor agrees to non-compete.',
      proposed_text: 'Effective 2028-06-01 Contractor has no non-compete.',
    });
    expect(res.approved).toBe(false);
    expect(res.added_unexpected).toContain('date:2028-06-01');
  });

  it('blocks silent party legal name swap', () => {
    const res = evaluateDiffGuard({
      clause_id: 'C-06',
      trap_category: 'unlimited_indemnity',
      original_text: 'Acme Corp. indemnifies Beta Inc. without limit.',
      proposed_text: 'Gamma LLC indemnifies Beta Inc. up to cap.',
    });
    expect(res.approved).toBe(false);
    expect(res.added_unexpected).toContain('party:Gamma LLC');
  });

  it('blocks unexpected payment term change on non-payment trap category', () => {
    const res = evaluateDiffGuard({
      clause_id: 'C-07',
      trap_category: 'ai_training_rights',
      original_text: 'Payable Net 30. Vendor may train AI models.',
      proposed_text: 'Payable Net 90. Vendor shall not train AI models.',
    });
    expect(res.approved).toBe(false);
    expect(res.status).toBe('BLOCKED_COMMERCIAL_MUTATION');
  });

  it('allows targeted Net 90 -> Net 30 change on predatory_payment_terms', () => {
    const res = evaluateDiffGuard({
      clause_id: 'C-08',
      trap_category: 'predatory_payment_terms',
      original_text: 'Invoice of $10,000 is payable Net 90.',
      proposed_text: 'Invoice of $10,000 is payable Net 30.',
    });
    expect(res.approved).toBe(true);
    expect(res.status).toBe('APPROVED_TARGETED_TERM_CHANGE');
    expect(res.allowed_targeted_changes.length).toBeGreaterThanOrEqual(2);
  });

  it('allows targeted % change on auto_renewal_escalation while keeping fees locked', () => {
    const res = evaluateDiffGuard({
      clause_id: 'C-09',
      trap_category: 'auto_renewal_escalation',
      original_text: 'Agreement auto-renews with a 20% annual increase on the $2,000 fee.',
      proposed_text: 'Agreement auto-renews with a 3% annual increase on the $2,000 fee.',
    });
    expect(res.approved).toBe(true);
    expect(res.status).toBe('APPROVED_TARGETED_TERM_CHANGE');
  });

  it('blocks unexpected % change on non-escalation trap category', () => {
    const res = evaluateDiffGuard({
      clause_id: 'C-10',
      trap_category: 'derived_outputs_ownership',
      original_text: 'Vendor retains 100% of derived outputs.',
      proposed_text: 'Customer retains 50% of derived outputs.',
    });
    expect(res.approved).toBe(false);
  });
});
