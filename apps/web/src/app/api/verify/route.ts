import { NextRequest, NextResponse } from 'next/server';
import { verifyAuditReceipt, type AuditReceipt } from '@countermark/core';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const body = (await req.json()) as {
      receipt?: AuditReceipt;
      source_text?: string;
    };

    if (!body.receipt || typeof body.receipt !== 'object') {
      return NextResponse.json({ error: 'Missing receipt JSON object.' }, { status: 400 });
    }

    const verification = verifyAuditReceipt(body.receipt, body.source_text);
    return NextResponse.json(verification);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Receipt verification failed' },
      { status: 400 }
    );
  }
}
