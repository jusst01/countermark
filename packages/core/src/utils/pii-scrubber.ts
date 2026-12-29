export interface ScrubResult {
  scrubbedText: string;
  redactions: Array<{ kind: string; count: number }>;
}

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s.-]\d{3,4}[\s.-]\d{3,4}\b/g;
const SSN_RE = /\b\d{3}-\d{2}-\d{4}\b/g;
const EIN_RE = /\b\d{2}-\d{7}\b/g;
const IBAN_RE = /\b[A-Z]{2}\d{2}[A-Z0-9]{11,30}\b/g;
const ADDRESS_RE = /\b\d{1,5}\s+[A-Z][a-zA-Z0-9.\s]{2,28}\s(?:Street|St|Avenue|Ave|Road|Rd|Boulevard|Blvd|Drive|Dr|Lane|Ln|Suite|Ste|Way|Floor|Fl)\b\.?/gi;
const NAMED_PERSON_RE = /\b(Attn|Attention|Signed by|Contact|Founder|CEO|CTO|Counsel):\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){1,2})\b/g;

/**
 * Strips PII (emails, phone numbers, SSN/EIN, IBANs, street addresses, named contacts)
 * before sending ONLY flagged clause snippets to SN132 Kitani.
 */
export function scrubPII(text: string): ScrubResult {
  let out = text;
  const counts: Record<string, number> = {};

  const apply = (kind: string, regex: RegExp, replacement: string | ((m: string, ...args: string[]) => string)) => {
    let n = 0;
    out = out.replace(regex, (...args) => {
      n += 1;
      if (typeof replacement === 'function') {
        return replacement(args[0] as string, ...(args.slice(1) as string[]));
      }
      return replacement;
    });
    if (n > 0) counts[kind] = (counts[kind] ?? 0) + n;
  };

  apply('email', EMAIL_RE, '[EMAIL_REDACTED]');
  apply('ssn', SSN_RE, '[SSN_REDACTED]');
  apply('ein', EIN_RE, '[EIN_REDACTED]');
  apply('iban', IBAN_RE, '[IBAN_REDACTED]');
  apply('phone', PHONE_RE, '[PHONE_REDACTED]');
  apply('address', ADDRESS_RE, '[ADDRESS_REDACTED]');
  apply('person', NAMED_PERSON_RE, (_, label: string) => `${label}: [NAME_REDACTED]`);

  return {
    scrubbedText: out,
    redactions: Object.entries(counts).map(([kind, count]) => ({ kind, count })),
  };
}
