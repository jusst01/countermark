import type { ExtractedClause, NegotiationEmails, Severity, TrapCategory } from './types.js';

interface BaselineRule {
  trap_category: TrapCategory;
  severity: Severity;
  pattern: RegExp;
  legal_basis: string;
  plain_english_risk: string;
  replacement: (original: string) => string;
  rationale: string;
}

const RULES: BaselineRule[] = [
  {
    trap_category: 'ai_training_rights',
    severity: 'CRITICAL',
    pattern: /[^.!?\n]*(?:train(?:ing)?\s+(?:our|its|vendor(?:'s)?|the)?\s*(?:ai|machine learning|foundation|large language)?\s*models?|improve\s+(?:our|its|vendor(?:'s)?)\s+(?:ai\s+)?models?|perpetual[\s,]+irrevocable[\s,]+royalty-free\s+license\s+to\s+(?:customer|user|client)\s+(?:data|content|inputs?))[^.!?\n]*[.!?]?/gi,
    legal_basis: 'Enterprise AI DPA standard / Common Paper 2025-2026 benchmark',
    plain_english_risk: 'Grants the vendor broad permission to train foundation or shared AI models on your confidential inputs or customer data.',
    replacement: () =>
      'Vendor shall process Customer Data solely to provide the Services to Customer and shall not use Customer Data, Prompts, or Outputs to train, fine-tune, or improve any machine learning or artificial intelligence model for itself or any third party.',
    rationale: 'Eliminates unauthorized cross-customer AI model training rights while preserving core service delivery.',
  },
  {
    trap_category: 'derived_outputs_ownership',
    severity: 'HIGH',
    pattern: /[^.!?\n]*(?:derived\s+(?:data|outputs?|insights?)|aggregated\s+(?:and\s+)?de-?identified\s+outputs?|retains?\s+all\s+right[s,]?\s+title\s+and\s+interest\s+in\s+(?:any\s+)?(?:derived|outputs?|insights?))[^.!?\n]*[.!?]?/gi,
    legal_basis: 'Data ownership & IP boundary benchmark (GDPR/CCPA + AI Addenda)',
    plain_english_risk: 'Vendor claims broad ownership over derived insights or outputs generated from your business data.',
    replacement: () =>
      'As between the parties, Customer retains all right, title, and interest in Customer Data and all Outputs generated therefrom. Vendor may collect only strictly anonymized operational telemetry that cannot identify Customer or reconstruct Customer Content.',
    rationale: 'Locks ownership of derived outputs with the customer and limits telemetry to non-reidentifiable operational metrics.',
  },
  {
    trap_category: 'unlimited_indemnity',
    severity: 'CRITICAL',
    pattern: /[^.!?\n]*(?:unlimited\s+(?:liability|indemnification|indemnity)|shall\s+indemnify[^.!?\n]{0,120}(?:without\s+limit|all\s+claims\s+whatsoever|regardless\s+of\s+cap|excluding\s+any\s+cap))[^.!?\n]*[.!?]?/gi,
    legal_basis: 'Balanced commercial liability allocation',
    plain_english_risk: 'Exposes the buyer or contractor to uncapped third-party indemnification obligations far exceeding the contract value.',
    replacement: () =>
      'Each party shall indemnify the other solely for direct third-party claims arising from its gross negligence, willful misconduct, or material IP infringement, subject to the mutual aggregate liability cap set forth in this Agreement.',
    rationale: 'Converts one-sided unlimited indemnity into a mutual, capped indemnity aligned to fault.',
  },
  {
    trap_category: 'premature_ip_transfer',
    severity: 'CRITICAL',
    pattern: /[^.!?\n]*(?:(?:assigns?|transfers?)\s+all\s+(?:intellectual\s+property|ip|work\s+product)[^.!?\n]{0,120}(?:upon\s+creation|immediately|prior\s+to\s+payment|irrespective\s+of\s+payment))[^.!?\n]*[.!?]?/gi,
    legal_basis: 'Independent contractor IP retention standard',
    plain_english_risk: 'Transfers all intellectual property and source code ownership immediately upon creation — even if the client never pays the invoice.',
    replacement: () =>
      'All intellectual property rights in the final Deliverables shall transfer to Client solely upon Contractor\'s receipt of full and final payment of all undisputed fees due under this Agreement. Pre-existing background tools remain Contractor\'s property with a non-exclusive license to Client.',
    rationale: 'Ties IP transfer strictly to cleared full payment and protects reusable background IP.',
  },
  {
    trap_category: 'predatory_payment_terms',
    severity: 'HIGH',
    pattern: /[^.!?\n]*(?:Net[\s-]*(?:60|75|90|120)|within\s+(?:60|75|90|120)\s+(?:calendar\s+|business\s+)?days|pay[\s-]*when[\s-]*paid|only\s+after\s+client\s+receives?\s+payment)[^.!?\n]*[.!?]?/gi,
    legal_basis: 'California SB-988 (30-day default) & EU Late Payment Directive (2011/7/EU)',
    plain_english_risk: 'Delays payment to Net-60/90/120 or conditions payment on the client collecting from its own customer (pay-when-paid).',
    replacement: (original) => {
      const amounts = original.match(/(?:USD\s*|IDR\s*|CHF\s*|Rp\s*|\$|€|£|¥)\s*\d[\d,.]*(?:\s*(?:USD|EUR|GBP|CHF|JPY|IDR|k|m|million|thousand))?/gi) ?? [];
      const amountNote = amounts.length > 0 ? ` (${amounts.join(', ')})` : '';
      return `Client shall pay all undisputed invoices${amountNote} within Net 30 calendar days of invoice date, independent of payment from any third party. Undisputed overdue balances accrue statutory late interest and written-notice suspension rights.`;
    },
    rationale: 'Replaces predatory Net-60/90/pay-when-paid terms with Net 30 while preserving exact invoice amounts.',
  },
  {
    trap_category: 'unilateral_termination_no_kill_fee',
    severity: 'HIGH',
    pattern: /[^.!?\n]*(?:terminat(?:e|ion)\s+(?:for\s+convenience|at\s+any\s+time|immediately)[^.!?\n]{0,120}(?:without\s+(?:liability|penalty|kill\s+fee|compensation|refund)|no\s+obligation\s+to\s+pay))[^.!?\n]*[.!?]?/gi,
    legal_basis: 'Commercial kill-fee & wind-down fairness benchmark',
    plain_english_risk: 'Allows immediate unilateral termination without paying for work-in-progress, committed capacity, or a kill fee.',
    replacement: () =>
      'Either party may terminate for convenience upon thirty (30) calendar days written notice. Upon termination without cause by Client, Client shall pay for all work performed through the termination date plus reasonable non-cancellable wind-down commitments.',
    rationale: 'Guarantees payment for completed effort and adds fair advance notice.',
  },
  {
    trap_category: 'auto_renewal_escalation',
    severity: 'HIGH',
    pattern: /[^.!?\n]*(?:auto(?:matically)?[\s-]*renew(?:s|ed|al)?[^.!?\n]{0,140}(?:increase\s+(?:by|of)|escalation\s+of|up\s+to)\s*\d+(?:\.\d+)?%|\d+(?:\.\d+)?%\s*(?:annual\s+)?(?:price\s+)?(?:increase|escalation))[^.!?\n]*[.!?]?/gi,
    legal_basis: 'SaaS renewal transparency & SMB procurement standard',
    plain_english_risk: 'Locks the buyer into automatic renewal coupled with steep unilateral price hikes.',
    replacement: (original) =>
      original.replace(/\b(?:1[5-9]|[2-9]\d|\d{3})(?:\.\d+)?%/g, '3%') +
      ' Renewal requires at least sixty (60) days advance written reminder from Vendor, and Customer may opt out up to fifteen (15) days prior to renewal.',
    rationale: 'Caps annual renewal escalation at 3% and requires advance written renewal reminders.',
  },
  {
    trap_category: 'asymmetric_liability_cap',
    severity: 'HIGH',
    pattern: /[^.!?\n]*(?:liability\s+(?:shall\s+not\s+exceed|is\s+limited\s+to)[^.!?\n]{0,120}(?:one\s*\(1\)\s*month|thirty\s*\(30\)\s*days|\$\s*\d{1,3}(?:,\d{3})?)|aggregate\s+liability[^.!?\n]{0,120}(?:only\s+vendor|fees\s+paid\s+in\s+the\s+preceding\s+month))[^.!?\n]*[.!?]?/gi,
    legal_basis: 'Market-standard 12-month mutual liability cap',
    plain_english_risk: 'Caps the vendor\'s liability at a token amount (e.g. 1 month of fees) while leaving customer liability uncapped or much higher.',
    replacement: () =>
      'Except for breaches of confidentiality or IP obligations, each party\'s total aggregate liability shall be mutually capped at the total fees paid or payable during the twelve (12) months immediately preceding the claim.',
    rationale: 'Rebalances liability cap mutually to standard 12 months of fees.',
  },
  {
    trap_category: 'non_compete_overreach',
    severity: 'HIGH',
    pattern: /[^.!?\n]*(?:non-?compete|shall\s+not\s+(?:work\s+with|provide\s+services\s+to|solicit)[^.!?\n]{0,120}(?:competitor|similar\s+industry|worldwide|global))[^.!?\n]*[.!?]?/gi,
    legal_basis: 'FTC / California Business & Professions Code §16600 principles',
    plain_english_risk: 'Broadly bars an agency or freelancer from serving entire industries or geographies after the engagement ends.',
    replacement: () =>
      'Nothing in this Agreement restricts Contractor from providing non-conflicting services to other clients in the same industry, provided Contractor strictly protects Client\'s Confidential Information and does not reuse Client-specific deliverables.',
    rationale: 'Replaces unenforceable blanket non-compete with targeted confidentiality protections.',
  },
  {
    trap_category: 'asymmetric_venue_arbitration',
    severity: 'MEDIUM',
    pattern: /[^.!?\n]*(?:exclusive\s+(?:jurisdiction|venue)[^.!?\n]{0,120}(?:at\s+vendor(?:'s)?\s+discretion|binding\s+arbitration\s+at\s+client(?:'s)?\s+sole\s+choice)|waives?\s+(?:all\s+)?rights?\s+to\s+(?:a\s+jury|small\s+claims))[^.!?\n]*[.!?]?/gi,
    legal_basis: 'Neutral dispute resolution fairness benchmark',
    plain_english_risk: 'Forces disputes into a costly foreign or unilateral venue, stripping access to accessible local or small-claims remedies.',
    replacement: () =>
      'Any dispute shall be resolved by good-faith negotiation followed by neutral remote arbitration or competent courts in a mutually agreed neutral venue; either party may pursue eligible claims in small claims court.',
    rationale: 'Restores neutral remote forum selection and preserves small-claims access.',
  },
];

export interface BaselineRedlineResult {
  proposed_replacement: string;
  rationale: string;
  emails: NegotiationEmails;
}

/**
 * Clearly-labeled LOCAL_DETERMINISTIC_BASELINE extractor.
 * Used ONLY when SN28_TEE is NOT_CONFIGURED so judges can test all 3 mechanical
 * gates, live SN6/SN45/SN19 subnets, and .docx export with zero API keys.
 * NEVER attributed to any Bittensor subnet!
 */
export function extractBaselineClauses(sourceText: string): ExtractedClause[] {
  const results: ExtractedClause[] = [];
  const seenSlices = new Set<string>();

  for (const rule of RULES) {
    rule.pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.pattern.exec(sourceText)) !== null) {
      const slice = m[0].trim();
      if (slice.length < 18) continue;
      if (seenSlices.has(slice)) continue;
      seenSlices.add(slice);
      results.push({
        clause_id: `C-${String(results.length + 1).padStart(2, '0')}`,
        trap_category: rule.trap_category,
        severity: rule.severity,
        verbatim_quote: slice,
        legal_basis: rule.legal_basis,
        plain_english_risk: rule.plain_english_risk,
        source_engine: 'LOCAL_DETERMINISTIC_BASELINE',
      });
      // Capture at most 1 representative snippet per trap category for baseline clarity
      break;
    }
  }

  return results;
}

export function buildBaselineRedline(
  clauseId: string,
  trapCategory: TrapCategory,
  scrubbedClause: string,
  vendorName: string
): BaselineRedlineResult {
  const rule = RULES.find((r) => r.trap_category === trapCategory);
  const label = trapCategory.replace(/_/g, ' ');
  const proposed_replacement = rule ? rule.replacement(scrubbedClause) : scrubbedClause;
  const rationale = rule
    ? rule.rationale
    : 'Clarifies ambiguous commercial obligations while preserving core commercial terms.';

  const emails: NegotiationEmails = {
    collaborative: {
      subject: `Quick redline on ${label} (${clauseId}) — ${vendorName}`,
      body: `Hi ${vendorName} team,\n\nThanks for sending over the draft — we are excited to move forward. During review, ${clauseId} (${label}) stood out as slightly outside standard market terms. We proposed a targeted adjustment that keeps all commercial economics unchanged while protecting both sides.\n\nPlease review the attached Track Changes .docx and let us know if that works for your team.\n\nBest regards`,
    },
    firm: {
      subject: `Required revision: ${clauseId} (${label}) before signature`,
      body: `Hello,\n\nBefore we can execute the agreement with ${vendorName}, we need to resolve clause ${clauseId} (${label}). Our baseline review verified this language verbatim and flagged material asymmetric risk.\n\nWe have attached a surgical Word Track Changes redline keeping unrelated fees, dates, and parties untouched. Please confirm acceptance or propose balanced counsel-approved language.\n\nRegards`,
    },
    walk_away: {
      subject: `Final position on ${clauseId} (${label}) — ${vendorName}`,
      body: `Hello,\n\nThank you for your time on this agreement. Clause ${clauseId} (${label}) exceeds the risk boundary we are able to accept. If ${vendorName} can adopt the attached balanced wording, we are ready to sign promptly; otherwise we will need to pause execution and evaluate alternatives.\n\nPlease let us know how you would like to proceed.\n\nBest regards`,
    },
  };

  return { proposed_replacement, rationale, emails };
}
