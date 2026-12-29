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

const MAX_REQUEST_BYTES = 2 * 1024 * 1024; // 2 MB hard cap

const keylessExplorerLimiter = new DailyRateLimiter({
  maxPerIpDay: 60,
  maxGlobalDay: 1000,
});

function extractClientIp(req: NextRequest): string {
  const fwd = req.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return req.headers.get('x-real-ip') || '127.0.0.1';
}

function isPlausibleApiKey(val: string | undefined): boolean {
  if (!val) return false;
  const trimmed = val.trim();
  return trimmed.length >= 16 && /^[A-Za-z0-9._\-:]+$/.test(trimmed);
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const contentLength = Number(req.headers.get('content-length') || 0);
    if (contentLength > MAX_REQUEST_BYTES) {
      return NextResponse.json(
        { error: 'Request payload exceeds 2 MB limit.' },
        { status: 413 }
      );
    }

    const rawBody = await req.text();
    if (Buffer.byteLength(rawBody, 'utf8') > MAX_REQUEST_BYTES) {
      return NextResponse.json(
        { error: 'Request payload exceeds 2 MB limit.' },
        { status: 413 }
      );
    }

    const body = JSON.parse(rawBody) as {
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

    const ip = extractClientIp(req);

    // Always enforce global anti-abuse cap (60/IP/day) even when BYOK headers are provided,
    // so garbage x-byok-* headers can never bypass rate limiting.
    const antiAbuse = keylessExplorerLimiter.checkAndConsume({ ip, hasByokKeys: false });
    if (!antiAbuse.allowed) {
      return NextResponse.json(
        { error: `Rate limit reached (${antiAbuse.ip_limit}/IP/day). Please retry tomorrow.` },
        { status: 429 }
      );
    }

    const serverHasSaygm = Boolean(process.env.SAYGM_API_KEY?.trim());
    const serverHasKitani = Boolean(process.env.KITANI_API_KEY?.trim());
    const serverHasDesearch = Boolean(process.env.DESEARCH_API_KEY?.trim());
    const serverHasKeyed = serverHasSaygm || serverHasKitani || serverHasDesearch;

    // Bypass the strict starter-credit cap ONLY if the caller supplies plausible BYOK keys
    // covering EVERY configured server-side keyed subnet (so server credits are never spent).
    const coversAllServerKeys =
      (!serverHasSaygm || isPlausibleApiKey(byok.saygm_api_key)) &&
      (!serverHasKitani || isPlausibleApiKey(byok.kitani_api_key)) &&
      (!serverHasDesearch || isPlausibleApiKey(byok.desearch_api_key));

    let rateDecision = antiAbuse;
    if (serverHasKeyed) {
      rateDecision = sharedDailyRateLimiter.checkAndConsume({
        ip,
        hasByokKeys: coversAllServerKeys,
      });
      if (!rateDecision.allowed) {
        return NextResponse.json(
          {
            error:
              rateDecision.reason === 'IP_DAILY_CAP_EXCEEDED'
                ? `Daily public audit cap reached (${rateDecision.ip_limit}/IP/day). Provide valid BYOK keys to cover server-keyed subnets.`
                : `Global daily starter-credit cap reached (${rateDecision.global_limit}/day). Provide valid BYOK keys to continue.`,
            rate_limit: rateDecision,
          },
          { status: 429 }
        );
      }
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
