import type { CommercialInvariant, CommercialInvariantDiff, TrapCategory } from '../types.js';

const CURRENCY_RE = /(?:USD\s*|\$|€|£)\s*\d[\d,]*(?:\.\d{1,2})?(?:\s*(?:k|m|million|thousand))?|\b\d[\d,]*(?:\.\d{1,2})?\s*(?:USD|EUR|GBP)\b/gi;
const PERCENT_RE = /\b\d+(?:\.\d+)?%/g;
const PAYMENT_TERM_RE = /\b(?:Net[\s-]*\d{1,3}|within\s+\d{1,3}\s+(?:calendar\s+|business\s+)?days)\b/gi;
const DATE_RE = /\b(?:\d{4}-\d{2}-\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4})\b/gi;
const PARTY_RE = /\b[A-Z][A-Za-z0-9&.\-]{1,30}(?:\s+[A-Z][A-Za-z0-9&.\-]{1,30}){0,3}\s+(?:Inc\.|LLC|Ltd\.|Corp\.|Corporation|GmbH|Co\.|LP|Inc\b|Ltd\b|Corp\b|Co\b)/g;

function uniqueSorted(matches: RegExpMatchArray | null): string[] {
  if (!matches) return [];
  const norm = new Set(matches.map((m) => m.replace(/\s+/g, ' ').trim()));
  return [...norm].sort();
}

export function extractCommercialInvariants(text: string): CommercialInvariant {
  return {
    currency_amounts: uniqueSorted(text.match(CURRENCY_RE)),
    percentages: uniqueSorted(text.match(PERCENT_RE)),
    payment_terms: uniqueSorted(text.match(PAYMENT_TERM_RE)),
    dates: uniqueSorted(text.match(DATE_RE)),
    parties: uniqueSorted(text.match(PARTY_RE)),
  };
}

function diffSets(before: string[], after: string[]): { added: string[]; removed: string[] } {
  const bSet = new Set(before.map((v) => v.toLowerCase()));
  const aSet = new Set(after.map((v) => v.toLowerCase()));
  const added = after.filter((v) => !bSet.has(v.toLowerCase()));
  const removed = before.filter((v) => !aSet.has(v.toLowerCase()));
  return { added, removed };
}

/**
 * Gate 2 — Commercial-Lock Diff Guard.
 * Prevents AI redlines from silently mutating currency amounts, percentages,
 * dates, or legal party names. Permits payment-term changes ONLY on
 * `predatory_payment_terms` and percentage changes ONLY on `auto_renewal_escalation`
 * or `asymmetric_liability_cap` when explicitly labeled.
 */
export function evaluateDiffGuard(params: {
  clause_id: string;
  trap_category: TrapCategory;
  original_text: string;
  proposed_text: string;
}): CommercialInvariantDiff {
  const before = extractCommercialInvariants(params.original_text);
  const after = extractCommercialInvariants(params.proposed_text);

  const currencyDiff = diffSets(before.currency_amounts, after.currency_amounts);
  const percentDiff = diffSets(before.percentages, after.percentages);
  const paymentDiff = diffSets(before.payment_terms, after.payment_terms);
  const dateDiff = diffSets(before.dates, after.dates);
  const partyDiff = diffSets(before.parties, after.parties);

  const added_unexpected: string[] = [];
  const removed_unexpected: string[] = [];
  const allowed_targeted_changes: string[] = [];

  // Currency amounts & party names & dates are ALWAYS locked unless the clause itself removes an arbitrary cap
  for (const x of currencyDiff.added) added_unexpected.push(`currency:${x}`);
  for (const x of currencyDiff.removed) removed_unexpected.push(`currency:${x}`);
  for (const x of dateDiff.added) added_unexpected.push(`date:${x}`);
  for (const x of dateDiff.removed) removed_unexpected.push(`date:${x}`);
  for (const x of partyDiff.added) added_unexpected.push(`party:${x}`);
  for (const x of partyDiff.removed) removed_unexpected.push(`party:${x}`);

  // Payment terms allowed to change ONLY for predatory_payment_terms
  if (params.trap_category === 'predatory_payment_terms') {
    for (const x of paymentDiff.removed) allowed_targeted_changes.push(`payment_removed:${x}`);
    for (const x of paymentDiff.added) allowed_targeted_changes.push(`payment_added:${x}`);
  } else {
    for (const x of paymentDiff.added) added_unexpected.push(`payment:${x}`);
    for (const x of paymentDiff.removed) removed_unexpected.push(`payment:${x}`);
  }

  // Percentages allowed ONLY for auto_renewal_escalation
  if (params.trap_category === 'auto_renewal_escalation') {
    for (const x of percentDiff.removed) allowed_targeted_changes.push(`percent_removed:${x}`);
    for (const x of percentDiff.added) allowed_targeted_changes.push(`percent_added:${x}`);
  } else {
    for (const x of percentDiff.added) added_unexpected.push(`percent:${x}`);
    for (const x of percentDiff.removed) removed_unexpected.push(`percent:${x}`);
  }

  if (added_unexpected.length > 0 || removed_unexpected.length > 0) {
    return {
      clause_id: params.clause_id,
      trap_category: params.trap_category,
      before,
      after,
      added_unexpected,
      removed_unexpected,
      allowed_targeted_changes,
      status: 'BLOCKED_COMMERCIAL_MUTATION',
      approved: false,
      reason: `Commercial invariant changed outside permitted scope (added: ${added_unexpected.join(', ') || 'none'}; removed: ${removed_unexpected.join(', ') || 'none'}). Held for manual review.`,
    };
  }

  if (allowed_targeted_changes.length > 0) {
    return {
      clause_id: params.clause_id,
      trap_category: params.trap_category,
      before,
      after,
      added_unexpected,
      removed_unexpected,
      allowed_targeted_changes,
      status: 'APPROVED_TARGETED_TERM_CHANGE',
      approved: true,
      reason: `Targeted ${params.trap_category} remediation verified; all unrelated currency, date, and party invariants remain locked.`,
    };
  }

  return {
    clause_id: params.clause_id,
    trap_category: params.trap_category,
    before,
    after,
    added_unexpected,
    removed_unexpected,
    allowed_targeted_changes,
    status: 'APPROVED',
    approved: true,
    reason: 'All commercial invariants (currency, %, payment terms, dates, parties) preserved identically.',
  };
}
