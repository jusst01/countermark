import { NextResponse } from 'next/server';
import {
  fetchSn19ChainAnchor,
  querySn45AlphaRidgeFeed,
  querySn6NuminousGraph,
} from '@countermark/core';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const [sn6, sn45, sn19] = await Promise.all([
    querySn6NuminousGraph({ entities: ['Amazon'] }),
    querySn45AlphaRidgeFeed({ vendorName: 'OpenAI' }),
    fetchSn19ChainAnchor(),
  ]);

  const status = [
    {
      subnet_id: 'SN28',
      name: 'SayGM (Intel TDX TEE)',
      execution_mode: process.env.SAYGM_API_KEY?.trim() ? 'CONFIGURED_READY' : 'NOT_CONFIGURED',
      tier: '$1 free signup credit (no auto-charge)',
    },
    {
      subnet_id: 'SN132',
      name: 'Kitani (Uncensored Redliner)',
      execution_mode: process.env.KITANI_API_KEY?.trim() ? 'CONFIGURED_READY' : 'NOT_CONFIGURED',
      tier: '$0 free tier (200 req/day, email only)',
    },
    {
      subnet_id: 'SN6',
      name: 'Numinous (Corporate Graph)',
      execution_mode: sn6.execution_mode,
      latency_ms: sn6.latency_ms,
      tier: '$0 free keyless',
      indexed_companies: sn6.data?.total_companies_indexed ?? 0,
    },
    {
      subnet_id: 'SN45',
      name: 'AlphaRidge (Verified News)',
      execution_mode: sn45.execution_mode,
      latency_ms: sn45.latency_ms,
      tier: '$0 free keyless',
      live_items: sn45.data?.total_live_items_scanned ?? 0,
    },
    {
      subnet_id: 'SN75',
      name: 'Hippius (Decentralized S3 Vault)',
      execution_mode:
        process.env.HIPPIUS_BUCKET?.trim() &&
        process.env.HIPPIUS_ACCESS_KEY_ID?.trim() &&
        process.env.HIPPIUS_SECRET_ACCESS_KEY?.trim()
          ? 'CONFIGURED_READY'
          : 'LOCAL_SHA256_STAGED',
      tier: '$1 prepaid USDC/TAO (10 GB Free Starter)',
    },
    {
      subnet_id: 'SN19',
      name: 'Blockmachine (Finney RPC)',
      execution_mode: sn19.execution_mode,
      latency_ms: sn19.latency_ms,
      tier: '$0 free keyless',
      finney_block: sn19.data?.block_number ?? null,
    },
    {
      subnet_id: 'SN22',
      name: 'Desearch (Plug-and-Play #7)',
      execution_mode: process.env.DESEARCH_API_KEY?.trim() ? 'CONFIGURED_READY' : 'NOT_CONFIGURED',
      tier: 'Optional plug-and-play (auto-upgrades to 7/7 LIVE)',
    },
  ];

  const liveKeylessCount = [sn6, sn45, sn19].filter((h) => h.execution_mode === 'LIVE_KEYLESS').length;

  return NextResponse.json({
    ok: liveKeylessCount >= 2,
    service: 'countermark-web',
    checked_at: new Date().toISOString(),
    live_keyless_count: liveKeylessCount,
    subnets: status,
  });
}
