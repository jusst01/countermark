import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * x402 Machine-to-Machine Pay-Per-Audit Specification Endpoint.
 * Returns HTTP 402 Payment Required with structured pricing metadata ($0.50/contract).
 * No live payment settlement is executed in the hackathon demo.
 */
export async function POST(req: NextRequest) {
  const paymentHeader = req.headers.get('x-payment');
  if (!paymentHeader) {
    return NextResponse.json(
      {
        x402Version: 1,
        status: 'payment_required',
        resource: '/api/x402/audit',
        description: 'Countermark pay-per-audit endpoint: 6+1 Bittensor subnet audit + Track Changes .docx + RFC-8785 proof receipt.',
        accepts: [
          {
            scheme: 'exact',
            network: 'base-mainnet',
            asset: 'USDC',
            amount_usd: '0.50',
            amount_atomic: '500000',
            note: 'Commercialization specification — interactive web audits remain free via /api/audit with HMAC-IP daily cap.',
          },
        ],
      },
      {
        status: 402,
        headers: {
          'X-Payment-Required': 'x402; amount=0.50; currency=USDC; asset=base-usdc',
        },
      }
    );
  }

  return NextResponse.json(
    {
      status: 'spec_preview_only',
      message: 'x402 settlement verification is staged as commercialization spec. Use /api/audit for live audits.',
    },
    { status: 501 }
  );
}
