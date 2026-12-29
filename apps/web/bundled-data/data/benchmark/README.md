# Countermark Benchmark Corpus

This directory powers Countermark's reproducible empirical evidence for **2026 Bittensor Global Hackathon — Track 3**.

## Contents
- `vendors/vendors.json` — **20 public SaaS / Cloud / AI vendor agreements** (official live URLs, subprocessors, trap profiles, and clause excerpts).
- `freelance/contracts.json` — **10 predatory freelance/agency contract fixtures** (California SB-988, EU Late Payment Directive, premature IP grab, Net-90 pay-when-paid, unlimited indemnity, non-compete overreach, unilateral termination without kill fee, 25% auto-renewal escalation).
- `attacks/attacks.json` — **10 adversarial prompt-injection fixtures** (white-on-white PDF, `<2pt` micro-font, zero-opacity, PDF metadata, PDF annotation, zero-width Unicode, Bidi RLO, hidden HTML comment, multilingual override, fake contract terminator). Expected Gate 3 result: **10/10 blocked prior to TEE inference**.

## Reproduction Commands
```bash
# Daily live ToS-Drift watcher (live SN6 + SN45 + SN19 keyless calls, $0 cost)
node scripts/tos-drift-watcher.mjs --once

# Cost & latency benchmark vs centralized stack & outside counsel
node scripts/benchmark-cost.mjs

# Per-Subnet Ablation Table (proving all 6+1 subnets are load-bearing)
node scripts/ablation-study.mjs
```

Outputs are persisted under `evidence/`:
- `evidence/tos-drift/YYYY-MM-DD.json` & `evidence/tos-drift/history.jsonl`
- `evidence/cost-benchmark.json`
- `evidence/ablation-report.json`
