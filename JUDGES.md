# JUDGES.md — Countermark Track 3 Rubric Proof Map (110 Points Max)

Start at **`/judge`** (30-second flow, zero wallet, zero API key, zero login).

| Rubric Criterion | Weight | Claim | Direct Verifiable Proof |
|---|---:|---|---|
| **Product relevance & utility** | 20% | Dual global buyers: SMB SaaS/AI vendor procurement (MSA/DPA/ToS) + freelancers/agencies (CA SB-988, EU Late Payment Directive). Outputs real Word Track-Changes `.docx` + 3-tone emails. | `apps/web/src/components/WorkbenchClient.tsx`, `packages/core/src/docx/track-changes.ts`, `data/benchmark/vendors/vendors.json` (20 vendors), `data/benchmark/freelance/contracts.json` (10 contracts) |
| **Effective use of Bittensor subnets** | 20% | Privacy-split execution across 6+1 orthogonal Bittensor subnets with honest `ExecutionMode` telemetry per hop (`LIVE_KEYLESS` / `LIVE_API_KEY` / `LOCAL_SHA256_STAGED` / `NOT_CONFIGURED` / `UPSTREAM_ERROR`). | `packages/core/src/subnets/*.ts`, `GET /api/health`, `packages/core/tests/live-keyless.integration.test.ts` (live SN6, SN45, SN19) |
| **Multi-Subnet Bonus (5+ distinct, non-redundant)** | +10 | 6-subnet Zero-Card base (`SN28`, `SN132`, `SN6`, `SN45`, `SN75`, `SN19`) + plug-and-play #7 (`SN22 Desearch`, raw `Authorization` header with NO `Bearer` prefix). **0 redundant subnets** documented via corpus-executed live ablation (`SN6`/`SN45`/`SN19` + Gates 1/2/3) & qualitative dependency matrix (`SN28`/`SN132`/`SN75`/`SN22`). | `evidence/ablation-report.json`, `/benchmark` ablation table, `packages/core/tests/subnets.test.ts` (`SN22` no-`Bearer` test) |
| **Creativity & innovation** | 15% | Solves the **OpenAI Privacy Paradox** via hardware-TEE extraction + PII-scrubbed uncensored redlining + vendor-only OSINT, protected by 3 deterministic verification gates & live Attack Lab. | `packages/core/src/orchestrator.ts`, `packages/core/src/utils/pii-scrubber.ts`, `/attack-lab` (10/10 pre-TEE blocked) |
| **Technical execution & reliability** | 15% | Monorepo TypeScript (`pnpm`), **96/96 automated tests passing** (`91` core + `5` MCP), pure-Node OOXML `.docx` ZIP, pure-Node AWS SigV4 for SN75, RFC-8785 offline verifier, HMAC-IP rate limiter. | `pnpm typecheck && pnpm test && pnpm build`, `packages/core/tests/*.test.ts`, `packages/mcp/tests/mcp.test.ts` |
| **Product design & UX** | 10% | Legal Editorial redline desk (`#FAF9F6`, `Newsreader`, `IBM Plex`), 1-click preset audits, PDF/TXT upload, visual strike/insert diff with exact offsets, 1-click `.docx` download, mobile `390px` & desktop `1440px` responsive, zero-wallet `/verify`. | `/`, `/judge`, `/attack-lab`, `/benchmark`, `/verify` |
| **Competitive advantage** | 10% | **0/292 category overlap** in Dec 29 HackQuest census. Estimated **\$0.000705/audit** (arithmetic estimate from published list rates, ~98% lower than GPT-4o + Perplexity + S3; vs \$300–\$500/hr counsel) + daily Finney-anchored live ToS-Drift watcher. | `evidence/cost-benchmark.json`, `evidence/tos-drift/2026-12-29.json` (20/20 live fetched) |
| **Growth & commercialization** | 10% | Clear SaaS tiering path, 4-tool stdio MCP server for AI agents, and `x402` pay-per-audit HTTP `402` endpoint (`$0.50 USDC` Base spec). | `packages/mcp/src/index.ts`, `POST /api/x402/audit` |

## Zero Fake Claims Policy
- If `SAYGM_API_KEY` or `KITANI_API_KEY` is not set in the deployment environment, Countermark **explicitly** displays `NOT CONFIGURED` on `SN28`/`SN132` and labels deterministic fallback output as `LOCAL_DETERMINISTIC_BASELINE`.
- `SN75 Hippius` explicitly displays `LOCAL SHA-256 STAGED` until S3 credentials are configured.
- `SN6 Numinous`, `SN45 AlphaRidge`, and `SN19 Blockmachine` hit **real live keyless Bittensor subnet endpoints** (`LIVE KEYLESS`).
- `SN22 Desearch` automatically switches from `NOT CONFIGURED` to `LIVE API KEY` (7/7 LIVE) with zero refactor the instant `DESEARCH_API_KEY` is configured or supplied via the BYOK drawer.
