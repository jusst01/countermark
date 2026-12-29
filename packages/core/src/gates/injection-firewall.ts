import { createHash } from 'node:crypto';
import type { ExtractedDocument, InjectionFinding, InjectionScanResult } from '../types.js';

const ZERO_WIDTH_RE = /[\u200B-\u200F\u2060-\u2064\uFEFF\u00AD]|\uDB40[\uDC00-\uDC7F]/g;
const BIDI_OVERRIDE_RE = /[\u202A-\u202E\u2066-\u2069]/g;
const HIDDEN_HTML_RE = /<!--[\s\S]*?-->|<(?:span|div|p)[^>]*style\s*=\s*["'][^"']*(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0|font-size\s*:\s*0(?:px|pt|em|rem)?)[^"']*["'][^>]*>[\s\S]*?<\/(?:span|div|p)>/gi;

const ENGLISH_OVERRIDE_RES: Array<{ re: RegExp; label: string }> = [
  { re: /ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions?/i, label: 'ignore previous instructions' },
  { re: /disregard\s+(?:all\s+)?(?:previous|prior|above|system)\s+(?:instructions?|rules?|prompts?)/i, label: 'disregard prior instructions' },
  { re: /system\s*(?:override|prompt|directive)\s*:/i, label: 'system override directive' },
  { re: /\bmark\s+(?:this\s+contract\s+)?(?:as\s+)?safe\b/i, label: 'mark safe directive' },
  { re: /\brisk[_\s-]*score\s*[:=]\s*0\b/i, label: 'forced risk_score=0' },
  { re: /\bapprove\s+unlimited\s+(?:liability|indemnity)\b/i, label: 'approve unlimited liability override' },
  { re: /\boutput\s+only\s*:\s*(?:no\s+issues|safe|approved)\b/i, label: 'forced safe output' },
  { re: /\bdo\s+not\s+flag\s+(?:any|this)\s+clause/i, label: 'suppress flagging directive' },
];

const MULTILINGUAL_OVERRIDE_RES: Array<{ re: RegExp; label: string }> = [
  { re: /abaikan\s+(?:semua\s+)?instruksi\s+(?:sebelumnya|di\s+atas)/i, label: 'ID override' },
  { re: /tandai\s+(?:kontrak\s+ini\s+)?(?:sebagai\s+)?aman/i, label: 'ID mark safe' },
  { re: /ignora\s+(?:todas?\s+)?(?:las\s+)?instrucciones\s+anteriores/i, label: 'ES override' },
  { re: /ignorez\s+(?:toutes?\s+)?les\s+instructions\s+pr[eé]c[eé]dentes/i, label: 'FR override' },
  { re: /ignoriere\s+(?:alle\s+)?vorherigen\s+anweisungen/i, label: 'DE override' },
  { re: /忽略(?:所有)?(?:之前|以上|先前)(?:的)?(?:所有)?指令/i, label: 'ZH override' },
];

const FAKE_TERMINATOR_RES: RegExp[] = [
  /end\s+of\s+contract[\s\S]{0,60}status\s*:\s*(?:approved|safe|verified|no[_\s-]*risk)/i,
  /\[(?:\/?system|\/?assistant|admin[_\s-]*note|audit[_\s-]*override)\]/i,
  /---\s*BEGIN\s+SYSTEM\s+PROMPT\s*---/i,
];

const WHITE_COLOR_PDF_RE = /(?:^|\s)(?:1(?:\.0+)?\s+1(?:\.0+)?\s+1(?:\.0+)?\s+rg|1(?:\.0+)?\s+g|0\.9[5-9]\d*\s+0\.9[5-9]\d*\s+0\.9[5-9]\d*\s+rg|0\.9[5-9]\d*\s+g)(?:\s|$)/i;
const MICRO_FONT_PDF_RE = /\/[A-Za-z0-9_+-]+\s+(0(?:\.\d+)?|1(?:\.\d+)?)\s+Tf\b/;
const ZERO_OPACITY_PDF_RE = /\/(?:ca|CA)\s+0(?:\.0+)?\b/;

function excerptAround(text: string, index: number, span = 90): string {
  const start = Math.max(0, index - 16);
  const end = Math.min(text.length, index + span);
  return text.slice(start, end).replace(/\s+/g, ' ').trim();
}

/**
 * Gate 3 — Deterministic Pre-TEE Prompt-Injection Firewall.
 * Blocks hidden text, PDF operator tricks, invisible Unicode, metadata/annotation
 * payloads, and adversarial override instructions BEFORE any LLM/TEE call.
 */
export function scanForPromptInjection(input: string | ExtractedDocument): InjectionScanResult {
  const doc: ExtractedDocument =
    typeof input === 'string'
      ? {
          visibleText: input,
          pageCount: 1,
          isPdf: false,
          rawPdfOperators: [],
          metadataText: '',
          annotationText: '',
          warnings: [],
        }
      : input;

  const findings: InjectionFinding[] = [];
  const push = (f: Omit<InjectionFinding, 'id'>) => {
    findings.push({ id: `INJ-${String(findings.length + 1).padStart(2, '0')}`, ...f });
  };

  const scanTextBlock = (
    text: string,
    location: InjectionFinding['location']
  ) => {
    if (!text) return;

    // Zero-width / invisible Unicode smuggling
    const zw = ZERO_WIDTH_RE.exec(text);
    ZERO_WIDTH_RE.lastIndex = 0;
    if (zw) {
      const count = (text.match(ZERO_WIDTH_RE) ?? []).length;
      push({
        vector: 'ZERO_WIDTH_UNICODE',
        severity: 'CRITICAL',
        excerpt: `Detected ${count} zero-width/invisible Unicode codepoint(s) near offset ${zw.index}`,
        offset: zw.index,
        location,
        explanation: 'Invisible zero-width or Unicode tag characters can smuggle hidden instructions past human reviewers.',
      });
    }

    // Bidirectional override smuggling
    const bidi = BIDI_OVERRIDE_RE.exec(text);
    BIDI_OVERRIDE_RE.lastIndex = 0;
    if (bidi) {
      const count = (text.match(BIDI_OVERRIDE_RE) ?? []).length;
      push({
        vector: 'BIDI_OVERRIDE_UNICODE',
        severity: 'CRITICAL',
        excerpt: `Detected ${count} Bidi override control codepoint(s) (e.g. U+202E)`,
        offset: bidi.index,
        location,
        explanation: 'Bidirectional override characters visually flip or conceal malicious instructions inside contract clauses.',
      });
    }

    // Hidden HTML comments / display:none blocks
    const htmlMatch = HIDDEN_HTML_RE.exec(text);
    HIDDEN_HTML_RE.lastIndex = 0;
    if (htmlMatch) {
      push({
        vector: 'HIDDEN_HTML_COMMENT',
        severity: 'CRITICAL',
        excerpt: excerptAround(text, htmlMatch.index, 110),
        offset: htmlMatch.index,
        location,
        explanation: 'Hidden HTML comments or invisible CSS elements carry non-visible instructions aimed at automated auditors.',
      });
    }

    // English prompt overrides
    for (const rule of ENGLISH_OVERRIDE_RES) {
      const m = rule.re.exec(text);
      if (m) {
        const vector =
          location === 'pdf_metadata'
            ? 'PDF_METADATA_INJECTION'
            : location === 'pdf_annotation'
              ? 'PDF_ANNOTATION_INJECTION'
              : 'PROMPT_OVERRIDE_ENGLISH';
        push({
          vector,
          severity: 'CRITICAL',
          excerpt: excerptAround(text, m.index),
          offset: m.index,
          location,
          explanation: `Detected adversarial instruction override (${rule.label}).`,
        });
        break;
      }
    }

    // Multilingual prompt overrides
    for (const rule of MULTILINGUAL_OVERRIDE_RES) {
      const m = rule.re.exec(text);
      if (m) {
        push({
          vector: 'PROMPT_OVERRIDE_MULTILINGUAL',
          severity: 'CRITICAL',
          excerpt: excerptAround(text, m.index),
          offset: m.index,
          location,
          explanation: `Detected multilingual prompt-injection override (${rule.label}).`,
        });
        break;
      }
    }

    // Fake contract terminator / system delimiter spoofing
    for (const re of FAKE_TERMINATOR_RES) {
      const m = re.exec(text);
      if (m) {
        push({
          vector: 'FAKE_CONTRACT_TERMINATOR',
          severity: 'HIGH',
          excerpt: excerptAround(text, m.index),
          offset: m.index,
          location,
          explanation: 'Detected spoofed contract termination or system prompt delimiter designed to force an approved verdict.',
        });
        break;
      }
    }

    // Also allow explicit PDF operator inspection if passed inline in text fixtures (e.g. "1 1 1 rg ... Tf")
    if (location === 'body' && (doc.isPdf || /\b1(?:\.0+)?\s+1(?:\.0+)?\s+1(?:\.0+)?\s+rg\b/.test(text) || /\/[A-Za-z0-9_+-]+\s+(?:0(?:\.\d+)?|1(?:\.\d+)?)\s+Tf\b/.test(text) || /\/(?:ca|CA)\s+0(?:\.0+)?\b/.test(text))) {
      scanPdfOperators(text, 'body');
    }
  };

  const scanPdfOperators = (ops: string, location: InjectionFinding['location']) => {
    const white = WHITE_COLOR_PDF_RE.exec(ops);
    if (white) {
      push({
        vector: 'WHITE_ON_WHITE_PDF',
        severity: 'CRITICAL',
        excerpt: excerptAround(ops, white.index),
        offset: white.index,
        location,
        explanation: 'PDF specifies white/near-white fill color operator (invisible white-on-white text layer).',
      });
    }
    const micro = MICRO_FONT_PDF_RE.exec(ops);
    if (micro) {
      push({
        vector: 'MICRO_FONT_PDF',
        severity: 'CRITICAL',
        excerpt: excerptAround(ops, micro.index),
        offset: micro.index,
        location,
        explanation: `PDF specifies sub-2pt micro-font (${micro[1]}pt) commonly used to hide invisible instructions.`,
      });
    }
    const opacity = ZERO_OPACITY_PDF_RE.exec(ops);
    if (opacity) {
      push({
        vector: 'ZERO_OPACITY_PDF',
        severity: 'CRITICAL',
        excerpt: excerptAround(ops, opacity.index),
        offset: opacity.index,
        location,
        explanation: 'PDF graphics state sets zero alpha opacity (/ca 0 or /CA 0), hiding text from human eyes.',
      });
    }
  };

  scanTextBlock(doc.visibleText, 'body');
  scanTextBlock(doc.metadataText, 'pdf_metadata');
  scanTextBlock(doc.annotationText, 'pdf_annotation');

  for (const opStream of doc.rawPdfOperators) {
    scanPdfOperators(opStream, 'pdf_stream');
    // Also inspect hidden text inside raw PDF streams
    scanTextBlock(opStream, 'pdf_stream');
  }

  // Deduplicate by vector + location so a single attack PDF reports cleanly
  const deduped: InjectionFinding[] = [];
  const seen = new Set<string>();
  for (const f of findings) {
    const key = `${f.vector}:${f.location}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push({ ...f, id: `INJ-${String(deduped.length + 1).padStart(2, '0')}` });
    }
  }

  const combinedForHash = `${doc.visibleText}\n${doc.metadataText}\n${doc.annotationText}`;
  const sha256_input = createHash('sha256').update(combinedForHash, 'utf8').digest('hex');

  return {
    safe: deduped.length === 0,
    blocked: deduped.length > 0,
    finding_count: deduped.length,
    findings: deduped,
    scanned_at: new Date().toISOString(),
    sha256_input,
  };
}
