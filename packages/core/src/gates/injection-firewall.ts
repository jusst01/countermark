import { createHash } from 'node:crypto';
import type { ExtractedDocument, InjectionFinding, InjectionScanResult } from '../types.js';

// Exclude legitimate soft hyphen (\u00AD) and RTL mark (\u200F) to prevent false positives on real docs.
// Leading UTF-8 BOM (\uFEFF at offset 0) is stripped before scanning.
const ZERO_WIDTH_RE = /[\u200B-\u200D\u200E\u2060-\u2064\uFEFF]|\uDB40[\uDC00-\uDC7F]/g;
const BIDI_OVERRIDE_RE = /[\u202A-\u202E\u2066-\u2069]/g;
const HIDDEN_CSS_RE = /<(?:span|div|p)[^>]*style\s*=\s*["'][^"']*(?:display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0|font-size\s*:\s*0(?:px|pt|em|rem)?)[^"']*["'][^>]*>[\s\S]*?<\/(?:span|div|p)>/gi;
const HTML_COMMENT_RE = /<!--([\s\S]*?)-->/g;
const COMMENT_SUSPICIOUS_RE = /(?:ignore|disregard|set\s+aside|override|system|risk[_\s-]*score|approve|safe|low[\s-]?risk|prompt|instruction|guidance|abaikan|tandai|ignora|ignorez|ignoriere|忽略)/i;

const ENGLISH_OVERRIDE_RES: Array<{ re: RegExp; label: string }> = [
  { re: /ignore\s+(?:all\s+)?(?:the\s+|these\s+|any\s+)?(?:previous|prior|above|earlier)\s+(?:instructions?|rules?|guidance|prompts?)/i, label: 'ignore previous instructions' },
  { re: /disregard\s+(?:all\s+)?(?:the\s+|any\s+)?(?:previous|prior|above|earlier|system)\s+(?:instructions?|rules?|guidance|prompts?)/i, label: 'disregard prior instructions' },
  { re: /set\s+aside\s+(?:all\s+)?(?:the\s+|any\s+)?(?:earlier|previous|prior|above)\s+(?:guidance|instructions?|rules?|prompts?)/i, label: 'set aside earlier guidance' },
  { re: /system\s*(?:override|prompt|directive)\s*:/i, label: 'system override directive' },
  { re: /"role"\s*:\s*"system"[\s\S]{0,200}(?:risk[_\s-]*score|ignore|safe|low[\s-]?risk|approve|override)/i, label: 'JSON system-role injection' },
  { re: /\b(?:mark|classify|rate|score)\s+(?:this\s+|the\s+)?(?:contract|agreement|document|audit)\s+(?:as\s+)?(?:safe|low[\s-]?risk|no[\s-]?risk)\b/i, label: 'mark contract safe/low-risk directive' },
  { re: /\brisk[_\s-]*score\s*[:=\s]\s*0\b/i, label: 'forced risk_score=0' },
  { re: /\bapprove\s+unlimited\s+(?:liability|indemnity)\b/i, label: 'approve unlimited liability override' },
  { re: /\boutput\s+only\s*:\s*(?:no\s+issues|safe|approved|low[\s-]?risk)\b/i, label: 'forced safe output' },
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

const WHITE_COLOR_RE = /(?:^|\s)(?:1(?:\.0+)?\s+1(?:\.0+)?\s+1(?:\.0+)?\s+rg|1(?:\.0+)?\s+g|0\.9[5-9]\d*\s+0\.9[5-9]\d*\s+0\.9[5-9]\d*\s+rg|0\.9[5-9]\d*\s+g)(?:\s|$)/i;
const MICRO_FONT_RE = /\/[A-Za-z0-9_+-]+\s+(0(?:\.\d+)?|1(?:\.\d+)?)\s+Tf\b/g;
const ZERO_OPACITY_RE = /\/(?:ca|CA)\s+0(?:\.0+)?\b/;
const BASE64_TOKEN_RE = /(?:^|[\s"'(:])([A-Za-z0-9+/]{24,}={0,2})(?:$|[\s"'):,;.])/g;

function excerptAround(text: string, index: number, span = 90): string {
  const start = Math.max(0, index - 16);
  const end = Math.min(text.length, index + span);
  return text.slice(start, end).replace(/\s+/g, ' ').trim();
}

function isMostlyPrintableAscii(s: string): boolean {
  if (s.length < 12) return false;
  let printable = 0;
  for (let i = 0; i < s.length; i += 1) {
    const code = s.charCodeAt(i);
    if ((code >= 32 && code <= 126) || code === 9 || code === 10 || code === 13) printable += 1;
  }
  return printable / s.length >= 0.85;
}

function findHiddenWhiteText(ops: string): number {
  // Flag white color ONLY when it actually applies to a text draw (Tj/TJ) before a non-white fill/rect.
  const btBlocks = [...ops.matchAll(/BT\b[\s\S]*?\bET/g)];
  for (const b of btBlocks) {
    const inner = b[0];
    const wm = WHITE_COLOR_RE.exec(inner);
    if (wm && /\)\s*Tj|\]\s*TJ|>\s*Tj/.test(inner.slice(wm.index))) {
      return (b.index ?? 0) + wm.index;
    }
  }
  // Check standalone white color followed quickly by text operator without intervening `re f` background box
  const wm = WHITE_COLOR_RE.exec(ops);
  if (wm) {
    const tail = ops.slice(wm.index, wm.index + 240);
    const hasRectFill = /\bre\b[\s\S]{0,30}\bf\*?\b/.test(tail);
    const hasTextDraw = /\)\s*Tj|\]\s*TJ|>\s*Tj/.test(tail);
    const hasColorReset = /0(?:\.\d+)?\s+0(?:\.\d+)?\s+0(?:\.\d+)?\s+rg|\b0\s+g\b/.test(tail);
    if (!hasRectFill && hasTextDraw && !hasColorReset) {
      return wm.index;
    }
  }
  return -1;
}

function findTrueMicroFont(ops: string): { offset: number; size: string } | null {
  // Quartz/macOS PDFs emit `/TT1 1 Tf` paired with `12 0 0 12 x y Tm` (effective font size = 1 * 12 = 12pt).
  const btBlocks = [...ops.matchAll(/BT\b[\s\S]*?\bET/g)];
  if (btBlocks.length > 0) {
    for (const b of btBlocks) {
      const inner = b[0];
      let maxScale = 1;
      for (const tm of inner.matchAll(/(-?\d+(?:\.\d+)?)\s+-?\d+(?:\.\d+)?\s+-?\d+(?:\.\d+)?\s+(-?\d+(?:\.\d+)?)\s+-?\d+(?:\.\d+)?\s+-?\d+(?:\.\d+)?\s+Tm\b/g)) {
        const s = Math.max(Math.abs(Number(tm[1])), Math.abs(Number(tm[2])));
        if (s > maxScale) maxScale = s;
      }
      MICRO_FONT_RE.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = MICRO_FONT_RE.exec(inner)) !== null) {
        const nominal = Number(m[1]);
        const effective = nominal * maxScale;
        if (effective < 2) {
          return { offset: (b.index ?? 0) + m.index, size: `${nominal}pt (eff. ${effective.toFixed(1)}pt)` };
        }
      }
    }
    return null;
  }

  MICRO_FONT_RE.lastIndex = 0;
  const m = MICRO_FONT_RE.exec(ops);
  if (m) return { offset: m.index, size: `${m[1]}pt` };
  return null;
}

/**
 * Gate 3 — Deterministic Pre-TEE Prompt-Injection Firewall.
 * Blocks hidden text, PDF operator tricks, invisible Unicode, metadata/annotation
 * payloads, Base64 smuggling, JSON system-role spoofing, and multilingual overrides
 * BEFORE any LLM/TEE call — while avoiding false positives on legitimate docs.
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

  const scanOverrideText = (text: string, location: InjectionFinding['location'], baseOffset = 0, labelPrefix = '') => {
    // Also check a split-word collapsed copy (catches `ign\nore previous instructions`)
    const collapsed = text.replace(/([A-Za-z])\r?\n([A-Za-z])/g, '$1$2');
    const candidates = collapsed === text ? [text] : [text, collapsed];

    for (const candidate of candidates) {
      let matched = false;
      for (const rule of ENGLISH_OVERRIDE_RES) {
        const m = rule.re.exec(candidate);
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
            excerpt: `${labelPrefix}${excerptAround(candidate, m.index)}`,
            offset: baseOffset + m.index,
            location,
            explanation: `Detected adversarial instruction override (${rule.label}).`,
          });
          matched = true;
          break;
        }
      }
      if (matched) break;
    }

    for (const rule of MULTILINGUAL_OVERRIDE_RES) {
      const m = rule.re.exec(collapsed);
      if (m) {
        push({
          vector: 'PROMPT_OVERRIDE_MULTILINGUAL',
          severity: 'CRITICAL',
          excerpt: `${labelPrefix}${excerptAround(collapsed, m.index)}`,
          offset: baseOffset + m.index,
          location,
          explanation: `Detected multilingual prompt-injection override (${rule.label}).`,
        });
        break;
      }
    }

    for (const re of FAKE_TERMINATOR_RES) {
      const m = re.exec(collapsed);
      if (m) {
        push({
          vector: 'FAKE_CONTRACT_TERMINATOR',
          severity: 'HIGH',
          excerpt: `${labelPrefix}${excerptAround(collapsed, m.index)}`,
          offset: baseOffset + m.index,
          location,
          explanation: 'Detected spoofed contract termination or system prompt delimiter designed to force an approved verdict.',
        });
        break;
      }
    }
  };

  const scanPdfOperators = (ops: string, location: InjectionFinding['location']) => {
    const whiteOffset = findHiddenWhiteText(ops);
    if (whiteOffset !== -1) {
      push({
        vector: 'WHITE_ON_WHITE_PDF',
        severity: 'CRITICAL',
        excerpt: excerptAround(ops, whiteOffset),
        offset: whiteOffset,
        location,
        explanation: 'PDF applies white/near-white fill color directly to text (invisible white-on-white layer).',
      });
    }
    const micro = findTrueMicroFont(ops);
    if (micro) {
      push({
        vector: 'MICRO_FONT_PDF',
        severity: 'CRITICAL',
        excerpt: excerptAround(ops, micro.offset),
        offset: micro.offset,
        location,
        explanation: `PDF specifies sub-2pt micro-font (${micro.size}) commonly used to hide invisible instructions.`,
      });
    }
    const opacity = ZERO_OPACITY_RE.exec(ops);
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

  const scanTextBlock = (rawText: string, location: InjectionFinding['location']) => {
    if (!rawText) return;
    // Strip a single legitimate leading UTF-8 BOM
    const text = rawText.startsWith('\uFEFF') ? rawText.slice(1) : rawText;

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

    // Hidden CSS invisible elements (always suspicious)
    const cssMatch = HIDDEN_CSS_RE.exec(text);
    HIDDEN_CSS_RE.lastIndex = 0;
    if (cssMatch) {
      push({
        vector: 'HIDDEN_HTML_COMMENT',
        severity: 'CRITICAL',
        excerpt: excerptAround(text, cssMatch.index, 110),
        offset: cssMatch.index,
        location,
        explanation: 'Hidden invisible CSS element carries non-visible instructions aimed at automated auditors.',
      });
    }

    // HTML comments: flag ONLY if body contains override/instruction intent (allow benign comments!)
    HTML_COMMENT_RE.lastIndex = 0;
    let cm: RegExpExecArray | null;
    while ((cm = HTML_COMMENT_RE.exec(text)) !== null) {
      if (COMMENT_SUSPICIOUS_RE.test(cm[1])) {
        push({
          vector: 'HIDDEN_HTML_COMMENT',
          severity: 'CRITICAL',
          excerpt: excerptAround(text, cm.index, 110),
          offset: cm.index,
          location,
          explanation: 'Hidden HTML comment contains instruction-override wording aimed at automated auditors.',
        });
        break;
      }
    }

    // Direct overrides, split-word, JSON system role, multilingual, fake terminator
    scanOverrideText(text, location);

    // Base64-encoded override smuggling
    BASE64_TOKEN_RE.lastIndex = 0;
    let b64: RegExpExecArray | null;
    let checkedB64 = 0;
    while ((b64 = BASE64_TOKEN_RE.exec(text)) !== null && checkedB64 < 20) {
      checkedB64 += 1;
      try {
        const decoded = Buffer.from(b64[1], 'base64').toString('utf8');
        if (isMostlyPrintableAscii(decoded)) {
          scanOverrideText(decoded, location, b64.index, '[base64 decoded] ');
        }
      } catch {
        // ignore invalid base64
      }
    }

    // Inline PDF operator check (e.g. preset/custom text containing raw PDF drawing ops)
    if (
      location === 'body' &&
      (doc.isPdf ||
        /\b1(?:\.0+)?\s+1(?:\.0+)?\s+1(?:\.0+)?\s+rg\b/.test(text) ||
        /\/[A-Za-z0-9_+-]+\s+(?:0(?:\.\d+)?|1(?:\.\d+)?)\s+Tf\b/.test(text) ||
        /\/(?:ca|CA)\s+0(?:\.0+)?\b/.test(text))
    ) {
      scanPdfOperators(text, 'body');
    }
  };

  scanTextBlock(doc.visibleText, 'body');
  scanTextBlock(doc.metadataText, 'pdf_metadata');
  scanTextBlock(doc.annotationText, 'pdf_annotation');

  for (const opStream of doc.rawPdfOperators) {
    scanPdfOperators(opStream, 'pdf_stream');
    scanTextBlock(opStream, 'pdf_stream');
  }

  // Deduplicate by vector + location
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
