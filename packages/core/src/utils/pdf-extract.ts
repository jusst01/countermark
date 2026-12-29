import { inflateSync } from 'node:zlib';
import type { ExtractedDocument } from '../types.js';

function decodePdfLiteral(raw: string): string {
  return raw
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\')
    .replace(/\\([0-7]{1,3})/g, (_, oct: string) => String.fromCharCode(parseInt(oct, 8)));
}

function decodePdfHex(hex: string): string {
  const clean = hex.replace(/\s+/g, '');
  if (!clean) return '';
  const padded = clean.length % 2 === 1 ? `${clean}0` : clean;
  const bytes = Buffer.from(padded, 'hex');
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = '';
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    }
    return out;
  }
  return bytes.toString('latin1');
}

function extractTextFromPdfStream(streamText: string): string[] {
  const parts: string[] = [];
  const tjMatches = streamText.matchAll(/\(((?:\\.|[^\\()])*)\)\s*Tj/g);
  for (const m of tjMatches) {
    const decoded = decodePdfLiteral(m[1]);
    if (decoded.trim()) parts.push(decoded);
  }
  const hexTjMatches = streamText.matchAll(/<([0-9A-Fa-f\s]+)>\s*Tj/g);
  for (const m of hexTjMatches) {
    const decoded = decodePdfHex(m[1]);
    if (decoded.trim()) parts.push(decoded);
  }
  const tjArrayMatches = streamText.matchAll(/\[([\s\S]*?)\]\s*TJ/g);
  for (const m of tjArrayMatches) {
    const inner = m[1];
    const chunks: string[] = [];
    for (const token of inner.matchAll(/\(((?:\\.|[^\\()])*)\)|<([0-9A-Fa-f\s]+)>/g)) {
      if (token[1] !== undefined) chunks.push(decodePdfLiteral(token[1]));
      else if (token[2] !== undefined) chunks.push(decodePdfHex(token[2]));
    }
    const joined = chunks.join('');
    if (joined.trim()) parts.push(joined);
  }
  return parts;
}

/**
 * Extracts text AND adversarial PDF operator/metadata/annotation signals
 * from plain text or raw PDF buffers using Node built-in zlib (zero heavy deps).
 */
export function extractDocument(input: { text?: string; pdfBuffer?: Buffer }): ExtractedDocument {
  if (!input.pdfBuffer) {
    const text = input.text ?? '';
    const pages = text.split('\f');
    return {
      visibleText: text,
      pageCount: Math.max(1, pages.filter((p) => p.trim().length > 0).length || 1),
      isPdf: false,
      rawPdfOperators: [],
      metadataText: '',
      annotationText: '',
      warnings: [],
    };
  }

  const buf = input.pdfBuffer;
  const latin = buf.toString('latin1');
  const isPdf = latin.startsWith('%PDF-');
  if (!isPdf) {
    // Graceful fallback if caller passed UTF-8 bytes in pdfBuffer
    const text = buf.toString('utf8');
    return {
      visibleText: text,
      pageCount: Math.max(1, text.split('\f').length),
      isPdf: false,
      rawPdfOperators: [],
      metadataText: '',
      annotationText: '',
      warnings: ['Input bytes lacked %PDF- header; parsed as UTF-8 text.'],
    };
  }

  const warnings: string[] = [];
  const extractedLines: string[] = [];
  const rawPdfOperators: string[] = [];

  // Count page objects
  const pageMatches = latin.match(/\/Type\s*\/Page\b(?!s)/g);
  const pageCount = Math.max(1, pageMatches ? pageMatches.length : 1);

  // Extract Info / Metadata strings
  const metaChunks: string[] = [];
  for (const m of latin.matchAll(/\/(Title|Author|Subject|Keywords|Creator|Producer)\s*\(((?:\\.|[^\\()])*)\)/g)) {
    metaChunks.push(`${m[1]}: ${decodePdfLiteral(m[2])}`);
  }
  for (const m of latin.matchAll(/<x:xmpmeta[\s\S]*?<\/x:xmpmeta>/gi)) {
    metaChunks.push(m[0]);
  }

  // Extract annotation /Contents strings
  const annotChunks: string[] = [];
  for (const m of latin.matchAll(/\/Contents\s*\(((?:\\.|[^\\()])*)\)/g)) {
    annotChunks.push(decodePdfLiteral(m[1]));
  }

  // Parse PDF streams (inflate FlateDecode if compressed)
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(latin)) !== null) {
    const headerSlice = latin.slice(Math.max(0, match.index - 240), match.index);
    const streamRaw = Buffer.from(match[1], 'latin1');
    let decodedStream = match[1];
    if (/\/FlateDecode\b/.test(headerSlice)) {
      try {
        decodedStream = inflateSync(streamRaw).toString('latin1');
      } catch {
        warnings.push('One FlateDecode stream could not be inflated.');
      }
    }
    rawPdfOperators.push(decodedStream.slice(0, 8000));
    const lines = extractTextFromPdfStream(decodedStream);
    if (lines.length > 0) extractedLines.push(lines.join(' '));
  }

  // Also check uncompressed top-level text operators
  if (extractedLines.length === 0) {
    const fallbackLines = extractTextFromPdfStream(latin);
    if (fallbackLines.length > 0) extractedLines.push(fallbackLines.join(' '));
  }

  const visibleText = extractedLines.join('\n').trim() || (input.text ?? '');
  const words = visibleText.split(/\s+/).filter((w) => /[A-Za-z0-9]{2,}/.test(w));
  const nonPrintableCount = (visibleText.match(/[^\x09\x0A\x0C\x0D\x20-\x7E\u00A0-\u024F\u2010-\u2027\u20AC\u00A3\u00A5]/g) ?? []).length;
  const garbledRatio = visibleText.length > 0 ? nonPrintableCount / visibleText.length : 0;

  let extractionLowConfidence = false;
  let extractionReason: string | undefined;

  if (visibleText.length === 0 || (words.length < 15 && /\/Encoding\s*\/Identity-H\b/.test(latin))) {
    extractionLowConfidence = true;
    extractionReason =
      'This PDF appears to use scanned images or custom Identity-H font encodings without readable text. Please paste the contract text directly or upload a selectable-text PDF so no risks are missed.';
  } else if (visibleText.length > 40 && garbledRatio > 0.35) {
    extractionLowConfidence = true;
    extractionReason =
      'More than 35% of extracted PDF characters appear garbled or encoded. Please paste the contract text directly or upload a clean text PDF.';
  }

  return {
    visibleText,
    pageCount,
    isPdf: true,
    rawPdfOperators,
    metadataText: metaChunks.join('\n'),
    annotationText: annotChunks.join('\n'),
    warnings,
    extractionLowConfidence,
    extractionReason,
  };
}
