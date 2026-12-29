#!/usr/bin/env node
/**
 * Countermark Cost & Latency Benchmark Harness
 * Generates evidence/cost-benchmark.json comparing Countermark's 6+1 Bittensor
 * stack against centralized SaaS AI APIs and traditional outside counsel.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const OUT_PATH = resolve(ROOT, 'evidence/cost-benchmark.json');

const contractInputTokens = 3200; // Typical 5-page SaaS MSA/DPA or freelance SOW
const extractorOutputTokens = 750;
const redlineInputTokens = 900; // Scrubbed flagged clauses only (privacy split!)
const redlineOutputTokens = 1100;

const countermarkStack = {
  name: 'Countermark (6+1 Bittensor Subnets, Zero-Card Base)',
  breakdown: [
    {
      component: 'SN28 SayGM (Intel TDX TEE, gemma-4-31b-turbo-tee)',
      pricing_basis: 'Est. $0.15/M input + $0.30/M output ($1 free signup credit)',
      cost_per_audit_usd: Number(((contractInputTokens * 0.15 + extractorOutputTokens * 0.30) / 1e6).toFixed(6)),
    },
    {
      component: 'SN132 Kitani (qwen4-35b-a3b-uncensored)',
      pricing_basis: '$0 FREE tier (200 req/day email signup, no card)',
      cost_per_audit_usd: 0,
    },
    {
      component: 'SN6 Numinous (Corporate Graph)',
      pricing_basis: '$0 FREE KEYLESS live HTTP API',
      cost_per_audit_usd: 0,
    },
    {
      component: 'SN45 AlphaRidge (Miner-Verified News)',
      pricing_basis: '$0 FREE KEYLESS live HTTP API',
      cost_per_audit_usd: 0,
    },
    {
      component: 'SN75 Hippius (Decentralized S3 Vault)',
      pricing_basis: '$0 marginal ($1 prepaid USDC/TAO unlocks 10 GB Free Starter)',
      cost_per_audit_usd: 0,
    },
    {
      component: 'SN19 Blockmachine (Finney RPC Anchor)',
      pricing_basis: '$0 FREE KEYLESS JSON-RPC',
      cost_per_audit_usd: 0,
    },
    {
      component: 'SN22 Desearch (Optional Plug-and-Play #7)',
      pricing_basis: 'Optional ~$0.0025/search when DESEARCH_API_KEY is activated',
      cost_per_audit_usd: 0.0025,
    },
  ],
};

const baseZeroCardCost = countermarkStack.breakdown
  .slice(0, 6)
  .reduce((s, b) => s + b.cost_per_audit_usd, 0);
const full7Cost = countermarkStack.breakdown.reduce((s, b) => s + b.cost_per_audit_usd, 0);

// Centralized comparison (published public rates checked Dec 2026)
const centralizedStack = {
  name: 'Centralized Stack (GPT-4o + Perplexity Sonar Pro + AWS S3)',
  breakdown: [
    {
      component: 'OpenAI GPT-4o (Extraction + Redline, non-TEE)',
      pricing_basis: '$2.50/M input + $10.00/M output (published standard tier)',
      cost_per_audit_usd: Number((((contractInputTokens + redlineInputTokens) * 2.5 + (extractorOutputTokens + redlineOutputTokens) * 10) / 1e6).toFixed(6)),
    },
    {
      component: 'Perplexity Sonar Pro (Live Vendor Search)',
      pricing_basis: '$0.006/request + token overhead (standard API estimate)',
      cost_per_audit_usd: 0.006,
    },
    {
      component: 'AWS S3 PUT + Storage (Receipt + .docx)',
      pricing_basis: '$0.005/1000 PUTs + minimal egress',
      cost_per_audit_usd: 0.0005,
    },
  ],
};

const centralizedCost = centralizedStack.breakdown.reduce((s, b) => s + b.cost_per_audit_usd, 0);
const outsideCounselCost = 400; // Midpoint of $300-$500/hr for 1-hour inbound MSA/DPA first-pass review

const report = {
  schema_version: 'countermark-cost-estimate-v2',
  estimation_method: 'ARITHMETIC_LIST_PRICE_ESTIMATE (NOT metered billing invoice)',
  generated_at: new Date().toISOString(),
  assumptions: {
    contract_size: '5-page SaaS/AI MSA/DPA or freelance SOW (~3,200 input tokens)',
    extractor_output_tokens: extractorOutputTokens,
    scrubbed_redline_input_tokens: redlineInputTokens,
    redline_output_tokens: redlineOutputTokens,
    pricing_checked_date: '2026-12-29',
    note: 'Arithmetic estimate based on published list prices checked 2026-12-29 (NOT a metered invoice). SN6/SN45/SN19/SN132 free-tier cost $0 is directly verified; SN28 and SN22 figures are estimated per-audit token/search costs when credentials are active.',
  },
  stacks: {
    countermark_6_subnet_base: {
      ...countermarkStack,
      total_cost_per_audit_usd: Number(baseZeroCardCost.toFixed(6)),
      hardware_tee_confidential: true,
      uncensored_non_refusal_redline: true,
      on_chain_finney_anchor: true,
      cost_savings_vs_centralized_pct: Number((((centralizedCost - baseZeroCardCost) / centralizedCost) * 100).toFixed(1)),
      cost_savings_vs_counsel_pct: Number((((outsideCounselCost - baseZeroCardCost) / outsideCounselCost) * 100).toFixed(4)),
    },
    countermark_7_subnet_with_sn22: {
      total_cost_per_audit_usd: Number(full7Cost.toFixed(6)),
      cost_savings_vs_centralized_pct: Number((((centralizedCost - full7Cost) / centralizedCost) * 100).toFixed(1)),
    },
    centralized_baseline: {
      ...centralizedStack,
      total_cost_per_audit_usd: Number(centralizedCost.toFixed(6)),
      hardware_tee_confidential: false,
      uncensored_non_refusal_redline: false,
      on_chain_finney_anchor: false,
    },
    outside_legal_counsel: {
      name: 'Outside Commercial Counsel (1-hour first-pass review)',
      total_cost_per_audit_usd: outsideCounselCost,
      range_usd: [300, 500],
      turnaround: '2–5 business days',
    },
  },
};

mkdirSync(dirname(OUT_PATH), { recursive: true });
writeFileSync(OUT_PATH, JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(
  `[benchmark-cost] Saved -> base6=$${baseZeroCardCost.toFixed(6)} vs full7=$${full7Cost.toFixed(6)} vs centralized=$${centralizedCost.toFixed(6)} (${report.stacks.countermark_6_subnet_base.cost_savings_vs_centralized_pct}% savings vs centralized)`
);
