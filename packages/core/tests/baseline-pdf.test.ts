import { deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { extractDocument } from '../src/utils/pdf-extract.js';
import { extractBaselineClauses, buildBaselineRedline } from '../src/deterministic-baseline.js';
import { evaluateDiffGuard } from '../src/gates/diff-guard.js';

const CATEGORY_SAMPLES: Array<{ category: string; text: string }> = [
  { category: 'ai_training_rights', text: 'Vendor retains a perpetual, irrevocable, royalty-free license to Customer Data to train our AI models.' },
  { category: 'derived_outputs_ownership', text: 'Vendor retains all right, title and interest in any derived outputs and aggregated insights generated from usage.' },
  { category: 'unlimited_indemnity', text: 'Customer shall indemnify Vendor without limit for all claims whatsoever arising out of use.' },
  { category: 'premature_ip_transfer', text: 'Contractor assigns all intellectual property rights immediately upon creation prior to payment.' },
  { category: 'predatory_payment_terms', text: 'All invoices are payable Net 90 calendar days after Client receives payment from its customer.' },
  { category: 'unilateral_termination_no_kill_fee', text: 'Client may terminate for convenience immediately without liability or kill fee.' },
  { category: 'auto_renewal_escalation', text: 'Agreement shall automatically renew annually with an automatic price increase of 20% per term.' },
  { category: 'asymmetric_liability_cap', text: 'Vendor aggregate liability shall not exceed one (1) month of fees paid in the preceding month.' },
  { category: 'non_compete_overreach', text: 'Contractor agrees to a global non-compete and shall not provide services to any competitor in a similar industry worldwide.' },
  { category: 'asymmetric_venue_arbitration', text: 'All disputes are subject to exclusive jurisdiction and venue at Vendor\'s discretion.' },
];

describe('PDF Extractor & All 10 Baseline Trap Categories', () => {
  it.each(CATEGORY_SAMPLES)('detects and redlines trap category: $category', ({ category, text }) => {
    const clauses = extractBaselineClauses(text);
    expect(clauses.some((c) => c.trap_category === category)).toBe(true);
    const matched = clauses.find((c) => c.trap_category === category)!;
    expect(matched.source_engine).toBe('LOCAL_DETERMINISTIC_BASELINE');

    const redline = buildBaselineRedline(matched.clause_id, matched.trap_category, matched.verbatim_quote, 'TestVendor');
    expect(redline.proposed_replacement.length).toBeGreaterThan(20);
    expect(redline.emails.collaborative.body.length).toBeGreaterThan(20);
    expect(redline.emails.firm.body.length).toBeGreaterThan(20);
    expect(redline.emails.walk_away.body.length).toBeGreaterThan(20);

    const diff = evaluateDiffGuard({
      clause_id: matched.clause_id,
      trap_category: matched.trap_category,
      original_text: matched.verbatim_quote,
      proposed_text: redline.proposed_replacement,
    });
    expect(diff.approved).toBe(true);
  });

  it('inflates FlateDecode compressed PDF streams and extracts visible text', () => {
    const contentStream = 'BT /F1 12 Tf (Vendor may use Customer Data to train our AI models.) Tj ET';
    const compressed = deflateSync(Buffer.from(contentStream, 'latin1'));
    const pdf = Buffer.concat([
      Buffer.from('%PDF-1.4\n1 0 obj << /Type /Page >> endobj\n2 0 obj << /Filter /FlateDecode >>\nstream\n', 'latin1'),
      compressed,
      Buffer.from('\nendstream\nendobj\n%%EOF', 'latin1'),
    ]);
    const doc = extractDocument({ pdfBuffer: pdf });
    expect(doc.isPdf).toBe(true);
    expect(doc.pageCount).toBe(1);
    expect(doc.visibleText).toContain('train our AI models');
  });

  it('decodes TJ arrays and escaped parentheses in PDF streams', () => {
    const pdf = Buffer.from(
      '%PDF-1.4\n1 0 obj << /Type /Page >> endobj\nstream\nBT /F1 12 Tf [(Net ) (90 ) (\\(delayed\\))] TJ ET\nendstream\n%%EOF',
      'latin1'
    );
    const doc = extractDocument({ pdfBuffer: pdf });
    expect(doc.visibleText).toContain('Net 90 (delayed)');
  });
});
