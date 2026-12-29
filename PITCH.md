# PITCH.md — Countermark 3-Minute Demo Script & Judge Q&A

## 3-Minute Live Demo Flow
- **0:00–0:30 — The Hook (OpenAI Privacy Paradox):**
  "Every founder and freelancer signs vendor MSAs, AI DPAs, or predatory client SOWs. Outside counsel costs \$300–\$500/hr—and pasting an NDA into ChatGPT violates confidentiality when OpenAI or AWS is the vendor being audited. Meet **Countermark**."
- **0:30–1:15 — 1-Click Live Audit on `/`:**
  Click **Enterprise AI DPA** preset. Point out:
  - Raw text goes only to **SN28 SayGM (Intel TDX TEE)**; scrubbed clauses go to **SN132 Kitani**; vendor names go to **SN6 Numinous**, **SN45 AlphaRidge**, and plug-and-play **SN22 Desearch**; hashes anchor to **SN19 Blockmachine** Finney block.
  - Honest `ExecutionMode` badges: live keyless hops show `LIVE KEYLESS`, unconfigured keyed hops explicitly show `NOT CONFIGURED` or `LOCAL SHA-256 STAGED`—zero fake claims.
  - Exact PDF character offsets (`Page 1 · chars X-Y`) proven by Gate 1 and commercial-lock verified by Gate 2.
  - Click **Download .docx Track Changes** and copy a **firm** negotiation email.
- **1:15–1:45 — Attack Lab (`/attack-lab`):**
  Show **10/10 prompt-injection attacks blocked pre-TEE** (white-on-white PDF ops, `0.4pt` micro-font, `/ca 0` zero-opacity, metadata/annotation overrides, zero-width Unicode, Bidi RLO, HTML comments, multilingual ID override, fake contract terminator).
- **1:45–2:20 — Live Moat & Ablation (`/benchmark`):**
  Show **20/20 live public vendor ToS/DPA snapshots** anchored to Bittensor Finney, **Per-Subnet Ablation Table** (`0` redundant subnets across 6+1), and **\$0.000705/audit** (98% cheaper than GPT-4o + Perplexity + S3).
- **2:20–2:45 — Offline Verifier (`/verify`):**
  Paste exported receipt JSON + source text → Web Crypto recomputes RFC-8785 SHA-256 entirely in-browser. Flip 1 character → verification fails immediately.
- **2:45–3:00 — Commercialization & Close:**
  Highlight 4-tool MCP server + `POST /api/x402/audit` (`402 Payment Required`, \$0.50 USDC spec) + zero-card safe launch. "Countermark turns untrusted contract PDFs into verifiable, redlined `.docx` proof."

## Anticipated Judge Q&A
- **Q: Why 6+1 subnets instead of 1 model?**
  A: Each subnet solves a distinct trust boundary (hardware TEE extraction, non-refusal redlining on scrubbed snippets, corporate graph, miner-verified news, decentralized S3 proof vault, Finney chain-time anchor, live Web/X OSINT). Our ablation table (`evidence/ablation-report.json`) proves zero redundant hops.
- **Q: What happens when a judge opens the app with zero API keys?**
  A: `SN6`, `SN45`, and `SN19` execute live keyless (`LIVE KEYLESS`), all 3 deterministic gates + `.docx` Track Changes + Attack Lab + offline `/verify` work 100%, and unconfigured keyed subnets honestly display `NOT CONFIGURED` / `LOCAL SHA-256 STAGED` with an optional BYOK drawer.
- **Q: Isn't `SN22 Desearch` optional? Does it leak contract text?**
  A: Yes, optional plug-and-play #7 (auto-activates 7/7 LIVE with no refactor when `DESEARCH_API_KEY` is added, using raw `Authorization: <key>` without `Bearer`). It receives *only* the vendor name + trap category—zero contract text leaves the TEE.
- **Q: Is this legal advice?**
  A: No—clearly disclosed across UI, README, and every generated `.docx` dossier and receipt. Countermark is an informational contract risk, quote-verification, and redline-drafting tool.
