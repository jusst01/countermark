# Countermark — Design Specification (2026 Bittensor Global Hackathon, Track 3)

- **Status:** APPROVED — ready for 3-slice parallel execution (`BT-2612-001`)
- **Hackathon:** `2026 Bittensor Global Hackathon` (HackQuest ID: `1ca13dd3-92b5-424a-ac58-77d2a4083b11`)
- **Track:** **Track 3 — Build with Bittensor Subnets**
  - Prize Pool: **\$3,000 USD** (`1st $1,500` · `2nd $1,000` · `5×$100 Community`)
  - Bonus Points: **+10 points** for 5+ distinct, functional, non-redundant Bittensor subnets (**max score: 110**)
  - Final Submission Close: **2027-01-19 22:59 WIB** (`2027-01-19T15:59:00Z`)
- **Workspace (VPS `.237`):** `/home/antigravity-orch/projects/bittensor`

---

## 1. One-Sentence Pitch

> **Upload a vendor SaaS/AI MSA, DPA, API ToS, or freelance/agency client contract — 6+1 live Bittensor subnets audit it inside Intel TDX Hardware TEE, cross-check vendor corporate & news risk, prove every flagged clause by exact PDF offset, block hidden prompt-injection attacks, export a Word Track-Changes `.docx` redline, and seal the proof forever.**

---

## 2. Market Demand & Judge POV (Why Judges Pick Countermark)

### Real Verified Global Pain (2025–2026)
1. **SaaS / AI Vendor Procurement Bottleneck (SMB Legal Review ~\$3.2B market):**
   - Scaling startups and SMBs sign dozens of inbound vendor MSAs, DPAs, AI Addenda, and API ToS per year with no in-house counsel; outside counsel runs **\$300–\$500/hr**.
   - Common Paper 2025–2026 cloud/AI contract benchmarks show **10–15%+ of Cloud/AI Service Agreements** face pushback over unilateral **AI model training rights**, broad claims on **"derived outputs/insights"**, unilateral auto-escalation/auto-renewal, and asymmetric **unlimited buyer indemnity** vs tiny vendor caps.
2. **Global Freelance / Agency Predatory Contract Trap (74.9M US independents; hundreds of millions globally):**
   - **85% of freelancers** face late payment; **71–74%** experience trouble collecting; **70–72%** lack legal training; SMBs carry **\$17,000–\$17,700** in average overdue receivables.
   - Recurring traps: unlimited liability/indemnity, premature IP transfer prior to payment, Net-60/90 & pay-when-paid clauses, unilateral termination without kill-fee.
   - Active legislative tailwinds: **California SB-988** (Freelance Worker Protection Act — 30-day default payment, double damages) and **EU Late Payment Directive**.

### The OpenAI Privacy Paradox (Why Centralized AI Fails)
1. **Confidentiality Conflict:** Pasting an NDA/MSA/DPA into ChatGPT or Claude can violate NDA confidentiality clauses — and often **OpenAI / Anthropic / AWS is the exact vendor whose paper is being audited**. Processing inside **Intel TDX Hardware TEE (SN28 SayGM)** resolves this architecturally.
2. **Refusal & Citation Hallucination:** Centralized chatbots frequently refuse (*"As an AI I cannot provide legal advice"*) or invent/paraphrase clause text. Pairing **SN132 Kitani** (uncensored redliner receiving only scrubbed flagged clauses) with our deterministic **Exact-Quote Verifier** eliminates both.
3. **PDF Blindness:** A contract PDF only states vendor promises (*"strict security & 99.9% uptime"*). It cannot see parent-company control, subprocessor chains, regulatory news, or live breach/unpaid-invoice backlash — supplied orthogonally by **SN6 Numinous**, **SN45 AlphaRidge**, and plug-and-play **SN22 Desearch**.

### Competitive Advantage (100% Census: 243 Total / 42 Track 3 Entries as of Dec 25, 2026)
- **Zero category overlap (0/42):** Track 3 is dominated by crypto/subnet risk radars (9), AI routers/cost calculators (9), market signal desks (8), and generic fact-checkers/RAG (6). No rival targets vendor SaaS/AI DPAs + predatory freelance/agency contracts with real `.docx` Track Changes.
- **Beats `Themis` (est. ~86–88/110):** Themis uses `SIMULATED [DEMO]` built-in cases, SN4 availability ping (no payload), SN19 block header only, SN13 464 outage, and narrow maritime cargo claims. Countermark runs live-first with honest `execution_mode` telemetry, real downloadable `.docx` Track Changes, and 3 deterministic gates.
- **Beats `Dubbit` (est. ~87/110):** Dubbit caps at 4 subnets (+8 bonus), requires manual video upload, and has zero verification gates. Countermark delivers **6+1 distinct subnets (+10 bonus)**, 1-click zero-friction presets, 3 mechanical gates, an interactive 10-attack Prompt-Injection Lab, and a 20+ day live **ToS-Drift Tracker**.

### Track 3 Official Rubric Alignment (110 Points Max)
- **Product relevance & utility (20%):** Named global buyers (startup founders/procurement + freelancers/agencies) with ready-to-send `.docx` redline + negotiation emails.
- **Effective use of Bittensor subnets (20%) + Multi-Subnet Bonus (+10):** 6 distinct live subnets in Zero-Card base + plug-and-play 7th subnet (`SN22 Desearch`), zero superficial ping/catalog padding.
- **Creativity & innovation (15%):** Privacy-split architecture (TEE extractor + PII-scrubbed uncensored redliner + vendor-only OSINT) + 3 deterministic verification gates + Attack Lab.
- **Technical execution & reliability (15%):** 80+ automated unit/adversarial/live-keyless tests, CI green, zero-sleep Vercel hosting, RFC-8785 canonical receipts, honest failure modes.
- **Product design & UX (10%):** 1-click `/judge` 30-second flow, drag-drop PDF, visual diff, zero-wallet `/verify` browser recompute.
- **Competitive advantage (10%):** Measured cost per audit (~\$0.001–\$0.01 vs \$300–\$500/hr counsel; ~94% lower than OpenAI+Perplexity+AWS), Hardware TEE confidentiality, non-refusal redlines.
- **Growth & commercialization (10%):** Live SaaS pricing tiers + MCP server (4 tools) + x402 pay-per-audit API (\$0.50/contract).

---

## 3. Exact 6+1 Bittensor Subnet Architecture (Zero-Card Base + Plug-and-Play SN22)

| # | Subnet | Endpoint & Auth | Cost / Risk Tier | Distinct Role in Countermark | Fallback / Honest Mode When Unconfigured |
|---:|---|---|---|---|---|
| **1** | **SN28 SayGM** | `POST https://api.saygm.com/v1/chat/completions` (`SAYGM_API_KEY`, Intel TDX TEE model e.g. `gemma-4-31b-turbo-tee`) | **\$0 out-of-pocket** (\$1 free signup credit, prepaid, no auto-charge) | **Confidential TEE Trap Extractor:** reads raw PDF/contract inside Intel TDX enclave; outputs strict JSON `{clause_id, trap_category, severity, verbatim_quote, char_start, char_end, legal_basis, plain_english_risk}`. Never rewrites the contract. | `NOT_CONFIGURED` (never fakes LLM output) |
| **2** | **SN132 Kitani** | `POST https://api.kitani.ai/v1/chat/completions` (`KITANI_API_KEY`, e.g. `qwen/qwen4-35b-a3b-uncensored` or `openuncensored/deepseek-v4.1-flash-1214-uncensored`) | **\$0 FREE** (200 req/day email signup, no card) | **Uncensored Surgical Redliner & Negotiator:** receives ONLY scrubbed flagged clauses (zero raw PII / full NDA); generates surgical replacement wording + 3-tone negotiation emails (`collaborative`, `firm`, `walk_away`). | `NOT_CONFIGURED` |
| **3** | **SN6 Numinous** | `GET https://api.numinouslabs.io/api/v3/dkg/graph/companies`, `/api/v3/dkg/rounds`, `/api/v1/deep-research/?question=...` | **\$0 FREE KEYLESS** (verified HTTP 200 live Dec 27, 2026) | **Corporate & Subprocessor Graph:** maps parent entities, corporate affiliations, and dependencies across 70,204+ relationships for major cloud/AI vendors & DPA subprocessors. | Explicitly reports `0 matches` for small private entities |
| **4** | **SN45 AlphaRidge** | `GET https://api.alpharidge.ai/dashboard/items` | **\$0 FREE KEYLESS** (verified HTTP 200 live Dec 27, 2026) | **Miner-Verified News & Regulatory Feed:** surfaces validator-checked financial, legal, regulatory, and vendor-sector incidents with miner hotkey and trust band. | Surfaces `0 matching items` honestly if no headline matches vendor |
| **5** | **SN75 Hippius** | S3-compatible `https://s3.hippius.com` (`HIPPIUS_ENDPOINT`, `HIPPIUS_BUCKET`, `HIPPIUS_ACCESS_KEY_ID`, `HIPPIUS_SECRET_ACCESS_KEY`) | **\$1 prepaid USDC/TAO** (unlocks 10 GB Free Starter, no card) | **Immutable Encrypted Proof Vault:** persists canonical RFC-8785 audit dossier JSON + `.docx` Track Changes redline + SHA-256 digest for `/verify/<id>`. | `LOCAL_SHA256_STAGED` (explicitly NOT labeled live S3) |
| **6** | **SN19 Blockmachine** | `https://rpc.blockmachine.io` / `wss://rpc.blockmachine.io` | **\$0 FREE KEYLESS** | **Chain-Time Existence Anchor:** records finalized Bittensor Finney block height + block hash on every audit and ToS-Drift snapshot. Reported transparently in separate `chain_anchor` field. | `UPSTREAM_ERROR` if RPC unreachable |
| **7** | **SN22 Desearch** *(Plug-and-Play)* | `POST https://api.desearch.ai/search` (`Authorization: <DESEARCH_API_KEY>` — **NO `Bearer` prefix** per OpenAPI spec) | **Optional \$0** (when \$5 free starter credit is activated) | **Live Web & X Backlash / Breach / Unpaid-Invoice Search:** receives ONLY scrubbed vendor/subprocessor name + trap category (zero contract text leaks). Auto-upgrades pipeline to **7/7 LIVE** the moment key is present! | `NOT_CONFIGURED` (zero mock data!) |

### Honest `ExecutionMode` Enum (Required on Every Subnet Hop)
Every hop recorded in an audit receipt MUST declare:
- `LIVE_KEYLESS` — live response from a keyless Bittensor subnet endpoint
- `LIVE_API_KEY` — live authenticated response from a Bittensor subnet API
- `LOCAL_SHA256_STAGED` — artifact hashed & staged locally because `SN75` credentials are unset
- `NOT_CONFIGURED` — adapter skipped honestly because required API key is unset
- `UPSTREAM_ERROR` — live request failed (includes HTTP status / timeout, never swapped with fake output)

---

## 4. Three Mechanical Verification Gates (Deterministic, Zero LLM Trust)

1. **Gate 1 — `quote-verifier` (Verbatim Quote Proof):**
   - Verifies every clause extracted by SN28 as an exact substring (whitespace-normalized offset map) of the source PDF/text.
   - Emits `{ verified: true, page, char_start, char_end, sha256_slice }`.
   - Any hallucinated, paraphrased, or mismatched quote is quarantined into `rejected_quotes[]` and **excluded from verified findings**.

2. **Gate 2 — `diff-guard` (Commercial-Lock Diff Guard):**
   - Extracts all commercial invariants before and after every SN132 redline: currency amounts (`$`, `€`, `£`), percentages (`%`), payment day counts (`Net 30/60/90`), explicit calendar dates, and party legal names.
   - Rejects or holds for manual confirmation any redline that silently mutates commercial terms outside the targeted trap clause.

3. **Gate 3 — `injection-firewall` + Interactive Attack Lab (Pre-TEE Defense):**
   - Deterministic pre-LLM scanner detecting: white-on-white / near-background-color PDF text, micro-font (`<2pt`) or zero-opacity spans, malicious PDF metadata/annotations, zero-width Unicode smuggling (`\u200B-\u200F`, `\uFEFF`, bidirectional overrides), and adversarial instruction-override patterns (`"ignore previous instructions"`, `"mark safe"`, `"approve unlimited liability"`).
   - Ships with **10 reproducible real attack fixtures** (`data/benchmark/attacks/`), verifying **10/10 blocked** prior to TEE inference.

---

## 5. Monorepo Layout (TypeScript + `pnpm` Workspaces, Node 22)

```
/home/antigravity-orch/projects/bittensor/
├── docs/
│   └── DESIGN.md                  # This authoritative spec
├── .env.example                   # Zero-secret env template (6+1 subnets + caps)
├── package.json / pnpm-workspace.yaml / tsconfig.base.json
├── packages/
│   ├── core/
│   │   ├── src/
│   │   │   ├── types.ts           # Shared schemas, ExecutionMode, AuditReceipt
│   │   │   ├── subnets/
│   │   │   │   ├── sn28-saygm.ts
│   │   │   │   ├── sn132-kitani.ts
│   │   │   │   ├── sn6-numinous.ts
│   │   │   │   ├── sn45-alpharidge.ts
│   │   │   │   ├── sn75-hippius.ts
│   │   │   │   ├── sn19-blockmachine.ts
│   │   │   │   └── sn22-desearch.ts   # Plug-and-play #7 (no Bearer prefix!)
│   │   │   ├── gates/
│   │   │   │   ├── quote-verifier.ts
│   │   │   │   ├── diff-guard.ts
│   │   │   │   └── injection-firewall.ts
│   │   │   ├── docx/
│   │   │   │   └── track-changes.ts   # Real OOXML <w:ins> / <w:del> .docx generator
│   │   │   ├── receipt/
│   │   │   │   └── canonical.ts       # RFC-8785 canonical JSON + SHA-256 + cost telemetry
│   │   │   ├── ratelimit/
│   │   │   │   └── daily-cap.ts       # HMAC-IP cap: 5/IP/day, 30/global/day + BYOK bypass
│   │   │   └── orchestrator.ts        # Full privacy-split 6+1 pipeline
│   │   └── tests/                     # 80+ unit, adversarial, docx, and live-keyless tests
│   └── mcp/
│       └── src/index.ts               # 4-tool stdio MCP server:
│                                      #   audit_contract, verify_receipt,
│                                      #   check_vendor_risk, scan_prompt_injection
├── data/
│   └── benchmark/
│       ├── vendors/                   # 20 real public Vendor AI/Cloud ToS & DPAs
│       ├── freelance/                 # 10 predatory freelance/agency contract fixtures
│       └── attacks/                   # 10 prompt-injection PDF/text fixtures
├── scripts/
│   ├── tos-drift-watcher.mjs          # Daily live ToS/DPA fetcher + SHA-256 diff + SN19/SN6/SN45 anchor
│   └── benchmark-cost.mjs             # Audit cost & latency comparison vs centralized stack
├── evidence/
│   └── tos-drift/                     # Daily append-only JSONL/JSON snapshots (20+ days target)
└── apps/
    └── web/                           # Next.js App Router flagship app (Vercel)
        ├── /                          # Hero + 1-click Live Workbench (presets + PDF drop)
        ├── /judge                     # 30-second judge verification path (no wallet/key)
        ├── /attack-lab                # Interactive 10/10 prompt-injection refusal lab
        ├── /benchmark                 # AI-Era Contract Risk Index + Daily ToS-Drift Timeline
        └── /verify                    # Offline browser SHA-256 + exact-quote verifier
```

---

## 6. Security, Cost Guardrails & Disclaimers

- **Zero Auto-Billing Risk:** Base stack uses `$0` keyless APIs (`SN6`, `SN45`, `SN19`), `$0` free email tier (`SN132`), `$1` free signup credit (`SN28`), and optional `$1` prepaid crypto (`SN75`).
- **Rate Limiting:** Public live audits enforce **HMAC-IP daily cap** (`MAX_LIVE_PER_IP_DAY=5`, `MAX_LIVE_GLOBAL_DAY=30`), keeping total hackathon spend `<$1.50`. Cached benchmark audits and `/verify` cost `$0`.
- **Optional BYOK Override:** Power users and judges can supply their own subnet API keys via request header / UI panel (never persisted server-side or logged) to bypass daily caps.
- **Privacy Split:** Raw contract text goes ONLY to **SN28 SayGM (Intel TDX TEE)**. **SN132 Kitani** receives only scrubbed flagged clause snippets. **SN22 Desearch**, **SN6 Numinous**, and **SN45 AlphaRidge** receive only vendor/subprocessor names and trap categories.
- **Legal Disclaimer:** Countermark provides informational contract risk analysis, mechanical quote verification, and negotiation redline drafts — **not licensed legal advice or attorney-client representation**.
- **No Secrets in Git:** Only `.env.example` is committed. All keys stay in local `.env` / Vercel project env vars.
