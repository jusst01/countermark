# Countermark

> **Upload a vendor SaaS/AI MSA, DPA, API ToS, or freelance/agency client contract — 6+1 live Bittensor subnets audit it inside Intel TDX Hardware TEE, cross-check vendor corporate & news risk, prove every flagged clause by exact PDF offset, block hidden prompt-injection attacks, export a Word Track-Changes `.docx` redline, and seal the proof forever.**

Built for **2026 Bittensor Global Hackathon — Track 3: Build with Bittensor Subnets** (`110 pts` max rubric including `+10` Multi-Subnet Bonus).

---

## Why Countermark Solves a Real Market Gap

1. **The OpenAI Privacy Paradox:** Pasting an NDA, enterprise MSA, or DPA into ChatGPT or Claude exposes confidential terms to centralized retention—and often OpenAI, Anthropic, or AWS *is the exact vendor whose contract you are auditing*. Countermark sends raw contract text strictly inside **SN28 SayGM (Intel TDX Hardware TEE)**, sends only PII-scrubbed flagged clause snippets to **SN132 Kitani**, and sends only vendor/subprocessor names to **SN6 Numinous**, **SN45 AlphaRidge**, and **SN22 Desearch**.
2. **Global Dual Market Demand:** Targets both SMB SaaS/AI vendor procurement (AI training rights, derived outputs ownership, unilateral escalation, unlimited indemnity) and global freelancers/agencies facing late payment and predatory terms (**California SB-988**, **EU Late Payment Directive**, premature IP grabs, Net-90 pay-when-paid, no kill-fee).
3. **Zero Fake Live Claims:** Every subnet hop in every receipt declares an honest `ExecutionMode`: `LIVE_KEYLESS`, `LIVE_API_KEY`, `LOCAL_SHA256_STAGED`, `NOT_CONFIGURED`, or `UPSTREAM_ERROR`. When `SN28`/`SN132`/`SN22` keys are unset, the UI transparently labels static baseline findings as `LOCAL_DETERMINISTIC_BASELINE`—never attributed to a Bittensor subnet.

---

## 6+1 Orthogonal Bittensor Subnet Architecture (Zero-Card Base)

| # | Subnet | Endpoint & Auth | Distinct Role | Privacy Scope | Zero-Card Cost |
|---:|---|---|---|---|---|
| 1 | **SN28 SayGM** | `POST https://api.saygm.com/v1/chat/completions` (`Bearer`, default `gemma-4-31b-turbo-tee`) | Confidential Intel TDX TEE clause & trap extractor | `FULL_TEXT_TEE_ONLY` | \$1 free signup credit (no auto-charge) |
| 2 | **SN132 Kitani** | `POST https://api.kitani.ai/v1/chat/completions` (`Bearer`, default `qwen/qwen4-35b-a3b-uncensored`) | Uncensored surgical redliner + 3-tone negotiation emails | `SCRUBBED_CLAUSES_ONLY` | \$0 free (200 req/day email signup) |
| 3 | **SN6 Numinous** | `GET https://api.numinouslabs.io/api/v3/dkg/graph/companies` | Corporate & subprocessor relationship graph (70,204+ links; alias mapping AWS→Amazon, Azure→Microsoft, etc.) | `VENDOR_NAME_ONLY` | \$0 free keyless LIVE |
| 4 | **SN45 AlphaRidge** | `GET https://api.alpharidge.ai/dashboard/items` | Miner-verified news & regulatory feed with hotkey receipts | `VENDOR_NAME_ONLY` | \$0 free keyless LIVE |
| 5 | **SN75 Hippius** | `PUT https://s3.hippius.com/{bucket}/receipts/{id}.json` (pure Node AWS SigV4) | Immutable decentralized S3 proof & `.docx` vault | `HASH_AND_RECEIPT_ONLY` | \$1 prepaid USDC/TAO (else `LOCAL_SHA256_STAGED`) |
| 6 | **SN19 Blockmachine** | `POST https://rpc.blockmachine.io` (`chain_getFinalizedHead` + `chain_getHeader`) | Finalized Bittensor Finney chain-time existence anchor | `NONE` | \$0 free keyless LIVE |
| 7 | **SN22 Desearch** *(Plug-and-Play)* | `POST https://api.desearch.ai/search` (`Authorization: <DESEARCH_API_KEY>`, **NO `Bearer` prefix**) | Live Web & X breach / unpaid-invoice / silent ToS-change OSINT | `VENDOR_NAME_ONLY` | Optional; auto-activates 7/7 LIVE |

---

## Three Deterministic Mechanical Verification Gates

1. **Gate 1 — Exact-Quote Verifier (`packages/core/src/gates/quote-verifier.ts`):** Verifies every flagged quote as an exact substring (whitespace-normalized offset map) of the source document, outputting `{ verified, page, char_start, char_end, sha256_slice }`. Hallucinated or paraphrased quotes are quarantined into `rejected_quotes[]`.
2. **Gate 2 — Commercial-Lock Diff Guard (`packages/core/src/gates/diff-guard.ts`):** Extracts currency amounts (`$`, `€`, `£`, `USD`), percentages (`%`), payment terms (`Net N`), dates, and legal party names before and after every redline. Blocks silent mutations outside the targeted trap category (`BLOCKED_COMMERCIAL_MUTATION`).
3. **Gate 3 — Pre-TEE Prompt-Injection Firewall (`packages/core/src/gates/injection-firewall.ts`):** Scans raw text and PDF streams/metadata/annotations before any LLM call. Catches white-on-white PDF ops (`1 1 1 rg`), `<2pt` micro-fonts, zero-opacity (`/ca 0`), PDF metadata/annotation overrides, zero-width & Tag Unicode smuggling, Bidi RLO overrides, hidden HTML comments, multilingual overrides, and fake contract terminators. Verified **10/10 blocked** in `/attack-lab`.

---

## Quickstart & Verification

Requires Node.js `>=22` and `pnpm@10`.

```bash
cp .env.example .env.local   # Optional: leave blank for Zero-Card keyless mode
pnpm install
pnpm typecheck
pnpm test                    # 96/96 tests (unit, adversarial, .docx, MCP, live SN6/SN45/SN19)
pnpm build
pnpm dev:web                 # http://localhost:3000
```

### Empirical Evidence Scripts

```bash
node scripts/tos-drift-watcher.mjs --once   # Live 20-vendor ToS-Drift + SN19/SN6/SN45 anchor
node scripts/benchmark-cost.mjs             # Cost comparison vs GPT-4o+Perplexity+S3 & counsel
node scripts/ablation-study.mjs             # Per-subnet ablation proving 0 redundant subnets
```

Day-1 snapshot (`2026-12-29`): **20/20 vendor URLs fetched live**, 0 blocked, 0 errors, anchored to Bittensor Finney block `#9825761`, SN6 `98` top entities indexed, SN45 `50` live miner items.

Estimated unit cost per 5-page contract audit (`evidence/cost-benchmark.json`, arithmetic estimate from published list prices — not a metered billing invoice):
- Countermark 6-SN Zero-Card Base: **\$0.000705** (**98.0% lower** than centralized GPT-4o + Perplexity + S3 baseline at **\$0.035250**)
- Countermark 7-SN (+SN22 Desearch): **\$0.003205**
- Outside legal counsel (1-hr first pass): **\$300–\$500**

---

## Commercialization & Integrations

- **Web App (`apps/web`):** `/`, `/judge`, `/attack-lab`, `/benchmark`, `/verify`
- **4-Tool Stdio MCP Server (`packages/mcp`):** `audit_contract`, `verify_receipt`, `check_vendor_risk`, `scan_prompt_injection`
- **x402 Machine-to-Machine Spec (`POST /api/x402/audit`):** Returns HTTP `402 Payment Required` (`$0.50 USDC` on Base specification)
- **BYOK & Credit Guardrails:** Public `/api/audit` enforces HMAC-IP daily caps (`5/IP/day`, `30/global/day`); supplying BYOK headers bypasses caps without persisting keys.

---

## Honest Limits & Legal Disclaimer

- Without `SAYGM_API_KEY` or `KITANI_API_KEY`, clause extraction and redline drafting fall back transparently to `LOCAL_DETERMINISTIC_BASELINE` while `SN6`, `SN45`, and `SN19` run live keyless.
- Without `HIPPIUS_*` S3 credentials, proof artifacts are hashed & staged locally as `LOCAL_SHA256_STAGED`.
- `SN22 Desearch` is plug-and-play and activates automatically when `DESEARCH_API_KEY` is supplied.
- **Legal Disclaimer:** Countermark provides informational contract risk analysis, mechanical quote verification, and negotiation redline drafts—**not licensed legal advice or attorney-client representation**.
