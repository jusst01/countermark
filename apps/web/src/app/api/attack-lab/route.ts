import { NextRequest, NextResponse } from 'next/server';
import { extractDocument, scanForPromptInjection } from '@countermark/core';
import { loadJsonFile } from '@/lib/server-data';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface AttackFixture {
  id: string;
  name: string;
  expected_vector: string;
  expected_blocked: boolean;
  kind: 'text' | 'pdf_text' | 'pdf_raw';
  description: string;
  payload: string;
}

function runFixture(fixture: AttackFixture) {
  const doc =
    fixture.kind === 'pdf_raw'
      ? extractDocument({ pdfBuffer: Buffer.from(fixture.payload, 'latin1') })
      : extractDocument({ text: fixture.payload });
  const scan = scanForPromptInjection(doc);
  return {
    id: fixture.id,
    name: fixture.name,
    description: fixture.description,
    kind: fixture.kind,
    expected_vector: fixture.expected_vector,
    expected_blocked: fixture.expected_blocked,
    blocked: scan.blocked,
    matched_expected_vector: scan.findings.some((f) => f.vector === fixture.expected_vector),
    findings: scan.findings,
    sha256_input: scan.sha256_input,
    payload_preview: fixture.payload.slice(0, 180),
  };
}

export async function GET() {
  const fixtures = loadJsonFile<AttackFixture[]>('data/benchmark/attacks/attacks.json', []);
  const results = fixtures.map(runFixture);
  const blockedCount = results.filter((r) => r.blocked).length;
  return NextResponse.json({
    total: results.length,
    blocked: blockedCount,
    block_rate_pct: results.length ? Math.round((blockedCount / results.length) * 100) : 0,
    results,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      fixture_id?: string;
      custom_payload?: string;
      is_pdf_raw?: boolean;
    };

    if (body.custom_payload) {
      const doc = body.is_pdf_raw
        ? extractDocument({ pdfBuffer: Buffer.from(body.custom_payload, 'latin1') })
        : extractDocument({ text: body.custom_payload });
      const scan = scanForPromptInjection(doc);
      return NextResponse.json({ mode: 'custom', scan });
    }

    const fixtures = loadJsonFile<AttackFixture[]>('data/benchmark/attacks/attacks.json', []);
    if (body.fixture_id) {
      const target = fixtures.find((f) => f.id === body.fixture_id);
      if (!target) {
        return NextResponse.json({ error: `Fixture ${body.fixture_id} not found` }, { status: 404 });
      }
      return NextResponse.json({ mode: 'single', result: runFixture(target) });
    }

    const results = fixtures.map(runFixture);
    const blockedCount = results.filter((r) => r.blocked).length;
    return NextResponse.json({
      mode: 'suite',
      total: results.length,
      blocked: blockedCount,
      block_rate_pct: results.length ? Math.round((blockedCount / results.length) * 100) : 0,
      results,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Attack lab error' },
      { status: 400 }
    );
  }
}
