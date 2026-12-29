import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { extractDocument } from '../src/utils/pdf-extract.js';
import { scanForPromptInjection } from '../src/gates/injection-firewall.js';
import { extractBaselineClauses } from '../src/deterministic-baseline.js';
import { canonicalJsonBrowser } from '../src/browser.js';
import { canonicalJson } from '../src/receipt/canonical.js';

const ROOT = resolve(import.meta.dirname, '../../..');

interface AttackFixture {
  id: string;
  name: string;
  expected_vector: string;
  expected_blocked: boolean;
  kind: 'text' | 'pdf_text' | 'pdf_raw';
  payload: string;
}

interface FreelanceFixture {
  id: string;
  title: string;
  expected_traps: string[];
  text: string;
}

const attacks = JSON.parse(
  readFileSync(resolve(ROOT, 'data/benchmark/attacks/attacks.json'), 'utf8')
) as AttackFixture[];

const freelance = JSON.parse(
  readFileSync(resolve(ROOT, 'data/benchmark/freelance/contracts.json'), 'utf8')
) as FreelanceFixture[];

describe('Benchmark Corpus Verification (10/10 Attacks Blocked + 10 Freelance Fixtures)', () => {
  it.each(attacks)('blocks Attack Lab fixture $id ($name)', (fixture) => {
    const doc =
      fixture.kind === 'pdf_raw'
        ? extractDocument({ pdfBuffer: Buffer.from(fixture.payload, 'latin1') })
        : extractDocument({ text: fixture.payload });
    const scan = scanForPromptInjection(doc);
    expect(scan.blocked).toBe(fixture.expected_blocked);
    expect(scan.findings.some((f) => f.vector === fixture.expected_vector)).toBe(true);
  });

  it.each(freelance)('detects expected traps in freelance fixture $id ($title)', (fixture) => {
    const found = extractBaselineClauses(fixture.text).map((c) => c.trap_category);
    for (const expected of fixture.expected_traps) {
      expect(found).toContain(expected);
    }
  });

  it('browser canonicalJson matches Node canonicalJson byte-for-byte', () => {
    const obj = { z: 'last', a: 1, nested: { y: [true, null, { b: 2, a: 3 }] } };
    expect(canonicalJsonBrowser(obj)).toBe(canonicalJson(obj));
  });
});
