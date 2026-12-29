import type { CommercialInvariant, CommercialInvariantDiff, TrapCategory } from '../types.js';

const CURRENCY_RE =
  /(?:USD|EUR|GBP|CHF|JPY|CNY|CAD|AUD|SGD|IDR|Rp|\$|€|£|¥)\s*\d[\d,.]*(?:\s*(?:k|m|million|thousand|billion))?|\b\d[\d,.]*\s*(?:USD|EUR|GBP|CHF|JPY|CNY|CAD|AUD|SGD|IDR)\b/gi;
const PERCENT_RE = /\b\d+(?:\.\d+)?%/g;
const PAYMENT_TERM_RE = /\b(?:Net[\s-]*\d{1,3}|within\s+\d{1,3}\s+(?:calendar\s+|business\s+)?days)\b/gi;
const DURATION_RE =
  /\b(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty-five|sixty|ninety|one\s+hundred\s+twenty|\d{1,3})(?:\s*\(\d{1,3}\))?\s+(?:calendar\s+|business\s+)?(?:day|days|week|weeks|month|months|year|years)\b/gi;
const DATE_RE =
  /\b(?:\d{4}-\d{2}-\d{2}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4})\b/gi;
const PARTY_RE =
  /\b[A-Z][A-Za-z0-9&.\-]{1,30}(?:\s+[A-Z][A-Za-z0-9&.\-]{1,30}){0,3}\s+(?:Inc\.|LLC|Ltd\.|Corp\.|Corporation|GmbH|Co\.|LP|Inc\b|Ltd\b|Corp\b|Co\b)/g;

const ROLE_PAIRS: Array<[string, string]> = [
  ['customer', 'vendor'],
  ['customer', 'provider'],
  ['client', 'contractor'],
  ['client', 'vendor'],
];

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
    duration_terms: uniqueSorted(text.match(DURATION_RE)),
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

function detectRoleSwap(original: string, proposed: string): string | null {
  const lowerOrig = original.toLowerCase();
  const lowerProp = proposed.toLowerCase();
  // Balanced mutualization is intentionally permitted
  if (/\beach\s+party\b|\bmutual(?:ly)?\b/.test(lowerProp)) return null;

  for (const [a, b] of ROLE_PAIRS) {
    const origHasA = new RegExp(`\\b${a}\\b`).test(lowerOrig);
    const origHasB = new RegExp(`\\b${b}\\b`).test(lowerOrig);
    const propHasA = new RegExp(`\\b${a}\\b`).test(lowerProp);
    const propHasB = new RegExp(`\\b${b}\\b`).test(lowerProp);
    if (origHasA && !origHasB && !propHasA && propHasB) {
      return `role_swap:${a}->${b}`;
    }
    if (origHasB && !origHasA && !propHasB && propHasA) {
      return `role_swap:${b}->${a}`;
    }
  }
  return null;
}

function detectUnexpectedObligationFlip(
  trapCategory: TrapCategory,
  original: string,
  proposed: string
): string | null {
  const allowFlip = new Set<TrapCategory>([
    'ai_training_rights',
    'non_compete_overreach',
    'unilateral_termination_no_kill_fee',
    'unlimited_indemnity',
    'asymmetric_liability_cap',
  ]);
  if (allowFlip.has(trapCategory)) return null;

  const origMayNot = /\b(?:may|shall)\s+not\b/i.test(original);
  const propMayNot = /\b(?:may|shall)\s+not\b/i.test(proposed);
  if (origMayNot !== propMayNot && /\b(?:may|shall)\b/i.test(original) && /\b(?:may|shall)\b/i.test(proposed)) {
    return origMayNot ? 'polarity_flip:negated->affirmative' : 'polarity_flip:affirmative->negated';
  }
  return null;
}

/**
 * Gate 2 — Commercial-Lock Diff Guard.
 * Prevents AI redlines from silently mutating currency amounts (incl. Rp/CHF/¥/USD/EUR/GBP),
 * percentages, payment periods, spelled-out durations, dates, legal party names,
 * contracting roles, or unintended obligation polarity.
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
  const durationDiff = diffSets(before.duration_terms, after.duration_terms);
  const dateDiff = diffSets(before.dates, after.dates);
  const partyDiff = diffSets(before.parties, after.parties);

  const added_unexpected: string[] = [];
  const removed_unexpected: string[] = [];
  const allowed_targeted_changes: string[] = [];

  for (const x of currencyDiff.added) added_unexpected.push(`currency:${x}`);
  for (const x of currencyDiff.removed) removed_unexpected.push(`currency:${x}`);
  for (const x of dateDiff.added) added_unexpected.push(`date:${x}`);
  for (const x of dateDiff.removed) removed_unexpected.push(`date:${x}`);
  for (const x of partyDiff.added) added_unexpected.push(`party:${x}`);
  for (const x of partyDiff.removed) removed_unexpected.push(`party:${x}`);

  if (params.trap_category === 'predatory_payment_terms') {
    for (const x of paymentDiff.removed) allowed_targeted_changes.push(`payment_removed:${x}`);
    for (const x of paymentDiff.added) allowed_targeted_changes.push(`payment_added:${x}`);
  } else {
    for (const x of paymentDiff.added) added_unexpected.push(`payment:${x}`);
    for (const x of paymentDiff.removed) removed_unexpected.push(`payment:${x}`);
  }

  // Spelled-out / numeric durations are locked unless the trap explicitly rebalances duration
  const durationAllowed = new Set<TrapCategory>([
    'predatory_payment_terms',
    'asymmetric_liability_cap',
    'unilateral_termination_no_kill_fee',
    'auto_renewal_escalation',
    'non_compete_overreach',
  ]);
  if (durationAllowed.has(params.trap_category)) {
    for (const x of durationDiff.removed) allowed_targeted_changes.push(`duration_removed:${x}`);
    for (const x of durationDiff.added) allowed_targeted_changes.push(`duration_added:${x}`);
  } else {
    for (const x of durationDiff.added) added_unexpected.push(`duration:${x}`);
    for (const x of durationDiff.removed) removed_unexpected.push(`duration:${x}`);
  }

  if (params.trap_category === 'auto_renewal_escalation') {
    for (const x of percentDiff.removed) allowed_targeted_changes.push(`percent_removed:${x}`);
    for (const x of percentDiff.added) allowed_targeted_changes.push(`percent_added:${x}`);
  } else {
    for (const x of percentDiff.added) added_unexpected.push(`percent:${x}`);
    for (const x of percentDiff.removed) removed_unexpected.push(`percent:${x}`);
  }

  const roleSwap = detectRoleSwap(params.original_text, params.proposed_text);
  if (roleSwap) added_unexpected.push(roleSwap);

  const polarityFlip = detectUnexpectedObligationFlip(
    params.trap_category,
    params.original_text,
    params.proposed_text
  );
  if (polarityFlip) added_unexpected.push(polarityFlip);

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
    reason: 'All commercial invariants (currency, %, payment terms, durations, dates, parties) preserved identically.',
  };
}
