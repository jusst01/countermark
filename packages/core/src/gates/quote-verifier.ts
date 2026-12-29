import { createHash } from 'node:crypto';
import type { ExtractedClause, RejectedQuote, VerifiedClause } from '../types.js';

interface NormalizedMap {
  normalized: string;
  /** originalIndex[i] gives the index in sourceText corresponding to normalized[i] */
  originalIndex: number[];
}

function buildWhitespaceNormalizedMap(source: string): NormalizedMap {
  const chars: string[] = [];
  const originalIndex: number[] = [];
  let inWhitespace = false;

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i];
    if (/\s/.test(ch)) {
      if (!inWhitespace && chars.length > 0) {
        chars.push(' ');
        originalIndex.push(i);
        inWhitespace = true;
      }
    } else {
      chars.push(ch);
      originalIndex.push(i);
      inWhitespace = false;
    }
  }

  if (chars[chars.length - 1] === ' ') {
    chars.pop();
    originalIndex.pop();
  }

  return { normalized: chars.join(''), originalIndex };
}

function normalizeQuery(q: string): string {
  return q.trim().replace(/\s+/g, ' ');
}

function computePageAtOffset(source: string, charStart: number): number {
  let page = 1;
  for (let i = 0; i < Math.min(charStart, source.length); i += 1) {
    if (source[i] === '\f') page += 1;
  }
  return page;
}

export interface QuoteVerificationOutput {
  verified_clauses: VerifiedClause[];
  rejected_quotes: RejectedQuote[];
}

/**
 * Gate 1 — Exact-Quote Verifier.
 * Proves every extracted clause is a verbatim substring of sourceText
 * (exact match first, then whitespace-normalized offset map).
 * Quarantines any hallucinated or paraphrased quote into rejected_quotes[].
 */
export function verifyQuotes(
  sourceText: string,
  candidates: ExtractedClause[]
): QuoteVerificationOutput {
  const verified_clauses: VerifiedClause[] = [];
  const rejected_quotes: RejectedQuote[] = [];
  const normMap = buildWhitespaceNormalizedMap(sourceText);

  for (const clause of candidates) {
    const rawQuote = (clause.verbatim_quote ?? '').trim();
    if (!rawQuote) {
      rejected_quotes.push({
        clause_id: clause.clause_id,
        trap_category: clause.trap_category,
        attempted_quote: clause.verbatim_quote ?? '',
        reason: 'EMPTY_QUOTE',
        source_engine: clause.source_engine,
      });
      continue;
    }

    const quoteWords = rawQuote.split(/\s+/).filter(Boolean);
    if (rawQuote.length < 12 || quoteWords.length < 3) {
      rejected_quotes.push({
        clause_id: clause.clause_id,
        trap_category: clause.trap_category,
        attempted_quote: rawQuote,
        reason: 'TOO_SHORT_QUOTE',
        source_engine: clause.source_engine,
      });
      continue;
    }

    // 1. Exact literal match
    const exactIdx = sourceText.indexOf(rawQuote);
    if (exactIdx !== -1) {
      const char_start = exactIdx;
      const char_end = exactIdx + rawQuote.length;
      const exact_source_slice = sourceText.slice(char_start, char_end);
      if (exact_source_slice.includes('\f')) {
        rejected_quotes.push({
          clause_id: clause.clause_id,
          trap_category: clause.trap_category,
          attempted_quote: rawQuote,
          reason: 'CROSS_PAGE_QUOTE',
          source_engine: clause.source_engine,
        });
        continue;
      }
      const sha256_slice = createHash('sha256').update(exact_source_slice, 'utf8').digest('hex');
      verified_clauses.push({
        ...clause,
        verbatim_quote: exact_source_slice,
        verified: true,
        page: computePageAtOffset(sourceText, char_start),
        char_start,
        char_end,
        exact_source_slice,
        sha256_slice,
        normalized_match: false,
      });
      continue;
    }

    // 2. Whitespace-normalized match mapped back to exact original offsets
    const normQuery = normalizeQuery(rawQuote);
    const normIdx = normMap.normalized.indexOf(normQuery);
    if (normIdx !== -1 && normQuery.length > 0) {
      const char_start = normMap.originalIndex[normIdx];
      const lastNormPos = normIdx + normQuery.length - 1;
      const lastOrigIdx = normMap.originalIndex[lastNormPos];
      const char_end = lastOrigIdx + 1;
      const exact_source_slice = sourceText.slice(char_start, char_end);
      if (exact_source_slice.includes('\f')) {
        rejected_quotes.push({
          clause_id: clause.clause_id,
          trap_category: clause.trap_category,
          attempted_quote: rawQuote,
          reason: 'CROSS_PAGE_QUOTE',
          source_engine: clause.source_engine,
        });
        continue;
      }
      const sha256_slice = createHash('sha256').update(exact_source_slice, 'utf8').digest('hex');
      verified_clauses.push({
        ...clause,
        verbatim_quote: exact_source_slice,
        verified: true,
        page: computePageAtOffset(sourceText, char_start),
        char_start,
        char_end,
        exact_source_slice,
        sha256_slice,
        normalized_match: true,
      });
      continue;
    }

    // 3. Reject hallucinated or paraphrased quotes
    const probeWords = normQuery.toLowerCase().split(' ').filter((w) => w.length > 4);
    const lowerSource = sourceText.toLowerCase();
    const matchedWords = probeWords.filter((w) => lowerSource.includes(w)).length;
    const isParaphrase = probeWords.length >= 3 && matchedWords / probeWords.length >= 0.5;

    rejected_quotes.push({
      clause_id: clause.clause_id,
      trap_category: clause.trap_category,
      attempted_quote: rawQuote,
      reason: isParaphrase ? 'PARAPHRASED_MISMATCH' : 'NOT_FOUND_IN_SOURCE',
      source_engine: clause.source_engine,
    });
  }

  return { verified_clauses, rejected_quotes };
}
