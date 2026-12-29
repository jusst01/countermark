import { inflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { generateTrackChangesDocx } from '../src/docx/track-changes.js';
import { runContractAudit } from '../src/orchestrator.js';

function readZipEntries(buf: Buffer): Record<string, string> {
  const entries: Record<string, string> = {};
  let offset = 0;
  while (offset + 30 <= buf.length && buf.readUInt32LE(offset) === 0x04034b50) {
    const compressedSize = buf.readUInt32LE(offset + 18);
    const nameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLen + extraLen;
    const name = buf.subarray(nameStart, nameStart + nameLen).toString('utf8');
    const compressed = buf.subarray(dataStart, dataStart + compressedSize);
    entries[name] = inflateRawSync(compressed).toString('utf8');
    offset = dataStart + compressedSize;
  }
  return entries;
}

describe('OOXML Word Track-Changes .docx Generator', () => {
  it('produces a valid ZIP archive with required OOXML parts', async () => {
    const audit = await runContractAudit({
      text: 'Master Services Agreement. Customer grants Vendor a perpetual, irrevocable, royalty-free license to Customer Data to train our AI models & improve services <beta>.',
      vendor_name: 'CloudAI & Sons <Test>',
      allow_live_network: false,
    });

    const buf = generateTrackChangesDocx({
      vendorName: audit.vendor_name,
      auditId: audit.audit_id,
      createdAt: audit.receipt.created_at,
      verifiedClauses: audit.verified_clauses,
      redlines: audit.redlines,
      receipt: audit.receipt,
    });

    // ZIP local header magic PK\x03\x04
    expect(buf.readUInt32LE(0)).toBe(0x04034b50);
    expect(buf.toString('base64').startsWith('UEsDB')).toBe(true);

    const files = readZipEntries(buf);
    expect(Object.keys(files)).toEqual(
      expect.arrayContaining([
        '[Content_Types].xml',
        '_rels/.rels',
        'word/_rels/document.xml.rels',
        'word/document.xml',
        'word/comments.xml',
        'word/settings.xml',
        'word/styles.xml',
      ])
    );
  });

  it('embeds real <w:del>, <w:ins>, <w:trackRevisions/>, and XML-escaped text', async () => {
    const audit = await runContractAudit({
      text: 'Contractor assigns all IP immediately upon creation prior to payment. Invoice payable Net 90.',
      vendor_name: 'Agency <X> & Co.',
      allow_live_network: false,
    });

    expect(audit.docx_base64).toBeTruthy();
    const files = readZipEntries(Buffer.from(audit.docx_base64!, 'base64'));
    expect(files['word/document.xml']).toContain('<w:del ');
    expect(files['word/document.xml']).toContain('<w:ins ');
    expect(files['word/document.xml']).toContain('<w:delText ');
    expect(files['word/document.xml']).toContain('Agency &lt;X&gt; &amp; Co.');
    expect(files['word/comments.xml']).toContain('<w:comment ');
    expect(files['word/settings.xml']).toContain('<w:trackRevisions/>');
  });

  it('handles empty verified clauses cleanly with disclaimer intact', async () => {
    const audit = await runContractAudit({
      text: 'Simple mutual NDA with standard 2-year confidentiality period.',
      vendor_name: 'SafeVendor Inc.',
      allow_live_network: false,
    });
    const files = readZipEntries(Buffer.from(audit.docx_base64!, 'base64'));
    expect(files['word/document.xml']).toContain('No verified risk clauses matched');
    expect(files['word/document.xml']).toContain('NOT licensed legal advice');
  });
});
