import type { ChainAnchor, SubnetHopResult } from '../types.js';

const DEFAULT_RPC_URL = 'https://rpc.blockmachine.io';

export interface Sn19Options {
  rpcUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/**
 * SN19 Blockmachine — Finalized Bittensor Finney Chain-Time Existence Anchor (FREE KEYLESS LIVE).
 * Recorded transparently in a separate `chain_anchor` field (never conflated with clause risk).
 */
export async function fetchSn19ChainAnchor(
  opts: Sn19Options = {}
): Promise<SubnetHopResult<ChainAnchor>> {
  const start = Date.now();
  const checked_at = new Date().toISOString();
  const rpcUrl = opts.rpcUrl || process.env.BLOCKMACHINE_RPC_URL || DEFAULT_RPC_URL;
  const doFetch = opts.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 10000);

  try {
    const headRes = await doFetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'chain_getFinalizedHead',
        params: [],
      }),
      signal: controller.signal,
    });

    if (!headRes.ok) {
      return {
        subnet_id: 'SN19',
        subnet_name: 'Blockmachine (Finney RPC)',
        role: 'Chain-Time Existence Anchor (finalized Bittensor Finney block)',
        execution_mode: 'UPSTREAM_ERROR',
        endpoint: rpcUrl,
        latency_ms: Date.now() - start,
        cost_usd: 0,
        privacy_scope: 'NONE',
        error: `chain_getFinalizedHead HTTP ${headRes.status}`,
        checked_at,
      };
    }

    const headJson = (await headRes.json()) as { result?: string; error?: { message?: string } };
    if (!headJson.result) {
      throw new Error(headJson.error?.message || 'Missing finalized head hash');
    }

    const blockHash = headJson.result;
    const headerRes = await doFetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'chain_getHeader',
        params: [blockHash],
      }),
      signal: controller.signal,
    });

    if (!headerRes.ok) {
      return {
        subnet_id: 'SN19',
        subnet_name: 'Blockmachine (Finney RPC)',
        role: 'Chain-Time Existence Anchor',
        execution_mode: 'UPSTREAM_ERROR',
        endpoint: rpcUrl,
        latency_ms: Date.now() - start,
        cost_usd: 0,
        privacy_scope: 'NONE',
        error: `chain_getHeader HTTP ${headerRes.status}`,
        checked_at,
      };
    }

    const headerJson = (await headerRes.json()) as {
      result?: { number?: string; parentHash?: string; stateRoot?: string };
    };
    const hexNum = headerJson.result?.number ?? '0x0';
    const blockNumber = parseInt(hexNum, 16);

    const anchor: ChainAnchor = {
      network: 'bittensor-finney',
      rpc_url: rpcUrl,
      block_number: Number.isFinite(blockNumber) ? blockNumber : 0,
      block_hash: blockHash,
      parent_hash: String(headerJson.result?.parentHash ?? ''),
      state_root: String(headerJson.result?.stateRoot ?? ''),
      fetched_at: checked_at,
    };

    return {
      subnet_id: 'SN19',
      subnet_name: 'Blockmachine (Finney RPC)',
      role: 'Chain-Time Existence Anchor (finalized Bittensor Finney block)',
      execution_mode: 'LIVE_KEYLESS',
      endpoint: rpcUrl,
      latency_ms: Date.now() - start,
      cost_usd: 0,
      privacy_scope: 'NONE',
      data: anchor,
      note: `Anchored to finalized Finney block #${anchor.block_number.toLocaleString('en-US')}`,
      checked_at,
    };
  } catch (err) {
    return {
      subnet_id: 'SN19',
      subnet_name: 'Blockmachine (Finney RPC)',
      role: 'Chain-Time Existence Anchor',
      execution_mode: 'UPSTREAM_ERROR',
      endpoint: rpcUrl,
      latency_ms: Date.now() - start,
      cost_usd: 0,
      privacy_scope: 'NONE',
      error: err instanceof Error ? err.message : String(err),
      checked_at,
    };
  } finally {
    clearTimeout(timer);
  }
}
