# AGENTS.md — Automated Verification & Integration Guide

## Build, Typecheck & Test Commands
```bash
pnpm install
pnpm typecheck
pnpm test
pnpm build
```
Expected test result: **96/96 passing** (`91` in `@countermark/core` including live keyless integration against SN6, SN45, SN19; `5` in `@countermark/mcp`).

## Reproducible Evidence Scripts
```bash
node scripts/tos-drift-watcher.mjs --once   # Writes evidence/tos-drift/YYYY-MM-DD.json + history.jsonl
node scripts/benchmark-cost.mjs             # Writes evidence/cost-benchmark.json
node scripts/ablation-study.mjs             # Writes evidence/ablation-report.json
```

## Web App Routes (`apps/web`)
- `/` — Editorial Hero + 1-click Live Workbench (4 presets + PDF/TXT upload + BYOK drawer + `.docx` download)
- `/judge` — 30-second judge verification path (0 wallet, 0 key)
- `/attack-lab` — Interactive 10/10 prompt-injection refusal lab
- `/benchmark` — 20-vendor AI-Era Contract Risk Index + Daily ToS-Drift + Per-Subnet Ablation + Cost Benchmark
- `/verify` — Offline Web Crypto SHA-256 RFC-8785 + verbatim offset verifier

## API Endpoints
- `GET /api/health` — Live keyless probes (`SN6`, `SN45`, `SN19`) + honest config state for `SN28`, `SN132`, `SN75`, `SN22`
- `POST /api/audit` — Full privacy-split contract audit with HMAC-IP daily cap (`5/IP/day`, `30/global/day`) & optional `x-byok-*` headers
- `POST /api/verify` — Server-side RFC-8785 canonical SHA-256 + exact-offset verifier
- `GET /api/attack-lab` / `POST /api/attack-lab` — Execute Gate 3 on all 10 attack fixtures or a custom payload
- `GET /api/benchmark` — Corpus + ToS-Drift timeline + cost benchmark + ablation report
- `POST /api/x402/audit` — HTTP `402 Payment Required` x402 monetization spec (`$0.50 USDC` on Base)

## MCP Server (`packages/mcp`)
Stdio JSON-RPC 2.0 server (`node packages/mcp/dist/index.js`) exposing 4 tools:
1. `audit_contract`
2. `verify_receipt`
3. `check_vendor_risk`
4. `scan_prompt_injection`

## Safety Guardrails
- Never commit `.env` or `.env.local`.
- Never log or persist BYOK API keys sent in request headers.
- `SN22 Desearch` MUST send `Authorization: <DESEARCH_API_KEY>` **without** a `Bearer ` prefix.
