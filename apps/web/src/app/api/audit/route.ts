import { NextRequest, NextResponse } from 'next/server';
import {
  DailyRateLimiter,
  runContractAudit,
  sharedDailyRateLimiter,
  type BYOKConfig,
  type ContractType,
} from '@countermark/core';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const keylessExplorerLimiter = new DailyRateLimiter({
  maxPerIpDay: 60,
  maxGlobalDay: 1000,
});

function extractClientIp(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('x-real-ip') || '127.0.0.1';
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const body = (await req.json()) as {
      text?: string;
      pdf_base64?: string;
      filename?: string;
      vendor_name?: string;
      subprocessors?: string[];
      contract_type?: ContractType;
      byok?: BYOKConfig;
    };

    if ((!body.text || !body.text.trim()) && !body.pdf_base64) {
      return NextResponse.json(
        { error: 'Please provide contract text or upload a PDF file.' },
        { status: 400 }
      );
    }

    const byok: BYOKConfig = {
      saygm_api_key: req.headers.get('x-byok-saygm') || body.byok?.saygm_api_key || undefined,
      kitani_api_key: req.headers.get('x-byok-kitani') || body.byok?.kitani_api_key || undefined,
      desearch_api_key: req.headers.get('x-byok-desearch') || body.byok?.desearch_api_key || undefined,
      hippius_endpoint: body.byok?.hippius_endpoint || undefined,
      hippius_bucket: body.byok?.hippius_bucket || undefined,
      hippius_access_key_id: body.byok?.hippius_access_key_id || undefined,
      hippius_secret_access_key: body.byok?.hippius_secret_access_key || undefined,
    };

    const hasByokKeys = Boolean(
      byok.saygm_api_key || byok.kitani_api_key || byok.desearch_api_key || byok.hippius_access_key_id
    );

    const serverHasKeyedSubnets = Boolean(
      process.env.SAYGM_API_KEY?.trim() ||
        process.env.KITANI_API_KEY?.trim() ||
        process.env.DESEARCH_API_KEY?.trim()
    );

    const limiter = serverHasKeyedSubnets ? sharedDailyRateLimiter : keylessExplorerLimiter;
    const rateDecision = limiter.checkAndConsume({
      ip: extractClientIp(req),
      hasByokKeys,
    });

    if (!rateDecision.allowed) {
      return NextResponse.json(
        {
          error:
            rateDecision.reason === 'IP_DAILY_CAP_EXCEEDED'
              ? `Daily public audit cap reached (${rateDecision.ip_limit}/IP/day). Add optional BYOK keys to bypass limits.`
              : `Global daily starter-credit cap reached (${rateDecision.global_limit}/day). Add optional BYOK keys to continue immediately.`,
          rate_limit: rateDecision,
        },
        { status: 429 }
      );
    }

    const result = await runContractAudit({
      text: body.text,
      pdf_base64: body.pdf_base64,
      filename: body.filename,
      vendor_name: body.vendor_name,
      subprocessors: body.subprocessors,
      contract_type: body.contract_type,
      byok,
      allow_live_network: true,
    });

    return NextResponse.json({
      ...result,
      rate_limit: rateDecision,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unexpected audit failure' },
      { status: 500 }
    );
  }
}
