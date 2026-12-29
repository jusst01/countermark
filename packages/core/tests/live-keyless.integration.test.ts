import { describe, expect, it } from 'vitest';
import { querySn6NuminousGraph } from '../src/subnets/sn6-numinous.js';
import { querySn45AlphaRidgeFeed } from '../src/subnets/sn45-alpharidge.js';
import { fetchSn19ChainAnchor } from '../src/subnets/sn19-blockmachine.js';

describe('LIVE Keyless Bittensor Subnets Integration (SN6, SN45, SN19)', () => {
  it('SN6 Numinous responds LIVE_KEYLESS and finds Amazon for AWS alias', async () => {
    const res = await querySn6NuminousGraph({ entities: ['AWS', 'Meta'] });
    expect(res.execution_mode).toBe('LIVE_KEYLESS');
    expect(res.cost_usd).toBe(0);
    expect((res.data?.total_companies_indexed ?? 0)).toBeGreaterThan(10);
    expect(res.data?.matches.some((m) => m.name === 'Amazon')).toBe(true);
  });

  it('SN45 AlphaRidge responds LIVE_KEYLESS with live miner hotkey receipts', async () => {
    const res = await querySn45AlphaRidgeFeed({ vendorName: 'OpenAI' });
    expect(res.execution_mode).toBe('LIVE_KEYLESS');
    expect(res.cost_usd).toBe(0);
    expect((res.data?.total_live_items_scanned ?? 0)).toBeGreaterThan(0);
    expect(res.data?.latest_verified_hotkey).toBeTruthy();
  });

  it('SN19 Blockmachine responds LIVE_KEYLESS with finalized Bittensor Finney block', async () => {
    const res = await fetchSn19ChainAnchor();
    expect(res.execution_mode).toBe('LIVE_KEYLESS');
    expect(res.cost_usd).toBe(0);
    expect((res.data?.block_number ?? 0)).toBeGreaterThan(1_000_000);
    expect(res.data?.block_hash.startsWith('0x')).toBe(true);
  });
});
