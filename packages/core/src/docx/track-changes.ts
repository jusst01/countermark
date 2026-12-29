import { deflateRawSync } from 'node:zlib';
import type { AuditReceipt, RedlineSuggestion, VerifiedClause } from '../types.js';

function escapeXml(raw: string): string {
  // Strip XML 1.0 illegal control characters (including \u0000-\u0008, \u000B, \u000C form-feed, \u000E-\u001F, \uFFFE, \uFFFF)
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// Standard CRC32 table for pure-Node valid ZIP generation
const CRC_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i += 1) {
  let c = i;
  for (let j = 0; j < 8; j += 1) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[i] = c >>> 0;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

interface ZipEntry {
  name: string;
  data: Buffer;
}

function buildZip(entries: ZipEntry[]): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const compressed = deflateRawSync(entry.data);
    const crc = crc32(entry.data);

    // Local file header (30 bytes)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0, 6); // flags
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0x5521, 12); // mod date
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(entry.data.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra len

    localParts.push(localHeader, nameBuf, compressed);

    // Central directory header (46 bytes)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(8, 10); // deflate
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x5521, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(entry.data.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

export interface GenerateDocxInput {
  vendorName: string;
  auditId: string;
  createdAt: string;
  verifiedClauses: VerifiedClause[];
  redlines: RedlineSuggestion[];
  receipt: AuditReceipt;
}

/**
 * Generates a real, Word/LibreOffice/Google-Docs compatible OOXML `.docx` archive
 * containing native `<w:del>` and `<w:ins>` Track Changes revisions and linked
 * `<w:comment>` margin annotations (zero external paid API dependencies).
 */
export function generateTrackChangesDocx(input: GenerateDocxInput): Buffer {
  const redlineById = new Map<string, RedlineSuggestion>();
  for (const r of input.redlines) redlineById.set(r.clause_id, r);

  const author = 'Countermark Auditor';
  const dateIso = input.createdAt;
  let revId = 1;

  const bodyParagraphs: string[] = [];
  const commentItems: string[] = [];

  // Header & metadata
  bodyParagraphs.push(
    `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="34"/><w:color w:val="14181F"/></w:rPr><w:t>Countermark Redline Dossier</w:t></w:r></w:p>`
  );
  bodyParagraphs.push(
    `<w:p><w:r><w:rPr><w:sz w:val="20"/><w:color w:val="4B5563"/></w:rPr><w:t xml:space="preserve">Vendor / Counterparty: ${escapeXml(input.vendorName)}  |  Audit ID: ${escapeXml(input.auditId)}  |  Date: ${escapeXml(dateIso)}</w:t></w:r></w:p>`
  );
  bodyParagraphs.push(
    `<w:p><w:r><w:rPr><w:sz w:val="18"/><w:color w:val="4B5563"/></w:rPr><w:t xml:space="preserve">Canonical SHA-256: ${escapeXml(input.receipt.canonical_sha256)}</w:t></w:r></w:p>`
  );
  if (input.receipt.chain_anchor) {
    bodyParagraphs.push(
      `<w:p><w:r><w:rPr><w:sz w:val="18"/><w:color w:val="0F766E"/></w:rPr><w:t xml:space="preserve">Bittensor Finney Anchor (SN19 Blockmachine): Block #${input.receipt.chain_anchor.block_number} (${escapeXml(input.receipt.chain_anchor.block_hash)})</w:t></w:r></w:p>`
    );
  }
  bodyParagraphs.push(
    `<w:p><w:r><w:rPr><w:i/><w:sz w:val="18"/><w:color w:val="B45309"/></w:rPr><w:t xml:space="preserve">${escapeXml(input.receipt.disclaimer)}</w:t></w:r></w:p>`
  );

  // One tracked-changes section per verified clause
  if (input.verifiedClauses.length === 0) {
    bodyParagraphs.push(
      `<w:p><w:r><w:t>No verified risk clauses matched in this document.</w:t></w:r></w:p>`
    );
  } else {
    input.verifiedClauses.forEach((clause, idx) => {
      const commentId = idx;
      const redline = redlineById.get(clause.clause_id);
      const delRevId = revId++;
      const insRevId = revId++;

      bodyParagraphs.push(
        `<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="24"/><w:color w:val="14181F"/></w:rPr><w:t xml:space="preserve">${escapeXml(clause.clause_id)} — ${escapeXml(clause.trap_category.replace(/_/g, ' '))} [${escapeXml(clause.severity)}]</w:t></w:r></w:p>`
      );

      bodyParagraphs.push(
        `<w:p><w:r><w:rPr><w:sz w:val="18"/><w:color w:val="6B7280"/></w:rPr><w:t xml:space="preserve">Verified PDF Offset: Page ${clause.page}, chars ${clause.char_start}-${clause.char_end}  |  Slice SHA-256: ${escapeXml(clause.sha256_slice.slice(0, 16))}...</w:t></w:r></w:p>`
      );

      if (redline && redline.diff_guard.approved) {
        const diffStatus = 'COMMERCIAL_LOCK_PASS';
        bodyParagraphs.push(
          `<w:p>` +
            `<w:commentRangeStart w:id="${commentId}"/>` +
            `<w:del w:id="${delRevId}" w:author="${escapeXml(author)}" w:date="${escapeXml(dateIso)}">` +
              `<w:r><w:rPr><w:color w:val="B91C1C"/><w:strike/></w:rPr><w:delText xml:space="preserve">${escapeXml(clause.exact_source_slice)}</w:delText></w:r>` +
            `</w:del>` +
            `<w:r><w:t xml:space="preserve"> </w:t></w:r>` +
            `<w:ins w:id="${insRevId}" w:author="${escapeXml(author)}" w:date="${escapeXml(dateIso)}">` +
              `<w:r><w:rPr><w:color w:val="0F766E"/><w:u w:val="single"/></w:rPr><w:t xml:space="preserve">${escapeXml(redline.proposed_replacement)}</w:t></w:r>` +
            `</w:ins>` +
            `<w:commentRangeEnd w:id="${commentId}"/>` +
            `<w:r><w:rPr><w:rStyle w:val="CommentReference"/></w:rPr><w:commentReference w:id="${commentId}"/></w:r>` +
          `</w:p>`
        );

        commentItems.push(
          `<w:comment w:id="${commentId}" w:author="${escapeXml(author)}" w:date="${escapeXml(dateIso)}" w:initials="CM">` +
            `<w:p><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">${escapeXml(clause.clause_id)} (${escapeXml(clause.legal_basis)}) — ${escapeXml(diffStatus)}: </w:t></w:r>` +
            `<w:r><w:t xml:space="preserve">${escapeXml(clause.plain_english_risk)} | Redline rationale: ${escapeXml(redline.rationale)} [Engine: ${escapeXml(redline.source_engine)}]</w:t></w:r></w:p>` +
          `</w:comment>`
        );
      } else if (redline && !redline.diff_guard.approved) {
        // Gate 2 BLOCKED: Do NOT emit <w:del>/<w:ins>; keep original text intact with warning margin comment.
        bodyParagraphs.push(
          `<w:p><w:commentRangeStart w:id="${commentId}"/><w:r><w:t xml:space="preserve">${escapeXml(clause.exact_source_slice)}</w:t></w:r><w:commentRangeEnd w:id="${commentId}"/><w:r><w:rPr><w:rStyle w:val="CommentReference"/></w:rPr><w:commentReference w:id="${commentId}"/></w:r></w:p>`
        );
        commentItems.push(
          `<w:comment w:id="${commentId}" w:author="${escapeXml(author)}" w:date="${escapeXml(dateIso)}" w:initials="CM">` +
            `<w:p><w:r><w:rPr><w:b/><w:color w:val="B45309"/></w:rPr><w:t xml:space="preserve">[HELD BY COMMERCIAL-LOCK DIFF GUARD — MANUAL REVIEW REQUIRED]: </w:t></w:r>` +
            `<w:r><w:t xml:space="preserve">${escapeXml(redline.diff_guard.reason)} Automated redline was withheld from Track Changes to protect commercial terms. (${escapeXml(clause.plain_english_risk)})</w:t></w:r></w:p>` +
          `</w:comment>`
        );
      } else {
        bodyParagraphs.push(
          `<w:p><w:commentRangeStart w:id="${commentId}"/><w:r><w:t xml:space="preserve">${escapeXml(clause.exact_source_slice)}</w:t></w:r><w:commentRangeEnd w:id="${commentId}"/><w:r><w:commentReference w:id="${commentId}"/></w:r></w:p>`
        );
        commentItems.push(
          `<w:comment w:id="${commentId}" w:author="${escapeXml(author)}" w:date="${escapeXml(dateIso)}" w:initials="CM">` +
            `<w:p><w:r><w:t xml:space="preserve">${escapeXml(clause.plain_english_risk)} (${escapeXml(clause.legal_basis)})</w:t></w:r></w:p>` +
          `</w:comment>`
        );
      }
    });
  }

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/comments.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
  <Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/>
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments" Target="comments.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/>
</Relationships>`;

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyParagraphs.join('\n    ')}
    <w:sectPr>
      <w:pgSz w:w="12240" w:h="15840"/>
      <w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const commentsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:comments xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  ${commentItems.join('\n  ')}
</w:comments>`;

  const settingsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:trackRevisions/>
</w:settings>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/><w:sz w:val="22"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:pPr><w:spacing w:after="160"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="34"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading2">
    <w:name w:val="heading 2"/>
    <w:pPr><w:spacing w:before="240" w:after="80"/></w:pPr>
    <w:rPr><w:b/><w:sz w:val="24"/></w:rPr>
  </w:style>
  <w:style w:type="character" w:styleId="CommentReference">
    <w:name w:val="annotation reference"/>
    <w:rPr><w:sz w:val="16"/></w:rPr>
  </w:style>
</w:styles>`;

  return buildZip([
    { name: '[Content_Types].xml', data: Buffer.from(contentTypesXml, 'utf8') },
    { name: '_rels/.rels', data: Buffer.from(rootRelsXml, 'utf8') },
    { name: 'word/_rels/document.xml.rels', data: Buffer.from(docRelsXml, 'utf8') },
    { name: 'word/document.xml', data: Buffer.from(documentXml, 'utf8') },
    { name: 'word/comments.xml', data: Buffer.from(commentsXml, 'utf8') },
    { name: 'word/settings.xml', data: Buffer.from(settingsXml, 'utf8') },
    { name: 'word/styles.xml', data: Buffer.from(stylesXml, 'utf8') },
  ]);
}
