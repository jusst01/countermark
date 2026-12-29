import Link from 'next/link';
import { ArrowRight, CheckCircle2, ShieldAlert, FileCheck2, BarChart3 } from 'lucide-react';
import { fetchSn19ChainAnchor, querySn45AlphaRidgeFeed, querySn6NuminousGraph } from '@countermark/core';
import { ExecutionModeBadge } from '@/components/ExecutionModeBadge';
import { loadTosDriftData } from '@/lib/server-data';

export const dynamic = 'force-dynamic';

export default async function JudgePage() {
  const { history } = loadTosDriftData();
  const latest = history[history.length - 1] ?? null;

  const [sn6, sn45, sn19] = await Promise.all([
    querySn6NuminousGraph({ entities: ['Amazon'] }),
    querySn45AlphaRidgeFeed({ vendorName: 'OpenAI' }),
    fetchSn19ChainAnchor(),
  ]);

  const sn28Mode = process.env.SAYGM_API_KEY?.trim() ? 'CONFIGURED_READY' : 'NOT_CONFIGURED';
  const sn132Mode = process.env.KITANI_API_KEY?.trim() ? 'CONFIGURED_READY' : 'NOT_CONFIGURED';
  const sn75Mode =
    process.env.HIPPIUS_BUCKET?.trim() &&
    process.env.HIPPIUS_ACCESS_KEY_ID?.trim() &&
    process.env.HIPPIUS_SECRET_ACCESS_KEY?.trim()
      ? 'CONFIGURED_READY'
      : 'LOCAL_SHA256_STAGED';
  const sn22Mode = process.env.DESEARCH_API_KEY?.trim() ? 'CONFIGURED_READY' : 'NOT_CONFIGURED';

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10 sm:py-14 space-y-10">
      <header className="space-y-3 max-w-3xl">
        <h1 className="font-serif text-4xl font-semibold tracking-tight text-ink">
          30-Second Judge Verification Path
        </h1>
        <p className="text-base leading-relaxed text-muted">
          No wallet, no API key, no signup required. Walk through four live checks confirming Countermark&apos;s 6+1 orthogonal Bittensor subnets, three deterministic gates, downloadable Word Track-Changes <code className="font-mono text-sm text-ink">.docx</code>, and daily ToS-Drift evidence.
        </p>
      </header>

      <section className="space-y-4">
        {[
          {
            title: 'Run a live contract audit & download .docx Track Changes',
            desc: 'Click "Enterprise AI DPA" or "Predatory Net-90 Agency SOW" on the Workbench. Live keyless calls hit SN6 Numinous, SN45 AlphaRidge, and SN19 Blockmachine; Gate 1 verifies exact offsets; Gate 2 locks commercial terms; a genuine OOXML .docx downloads immediately.',
            href: '/',
            cta: 'Open Workbench',
            icon: FileCheck2,
            proof: 'HONEST MODE: unconfigured SN28/SN132/SN22 explicitly report NOT CONFIGURED, never faked.',
          },
          {
            title: 'Trigger Gate 3 against 10 real prompt-injection attacks',
            desc: 'Run the Attack Lab to verify 10/10 adversarial vectors—white-on-white PDF text, 0.4pt micro-font, /ca 0 opacity, metadata injection, zero-width Unicode, Bidi RLO, HTML comments, multilingual override, and fake contract terminator—are halted pre-TEE.',
            href: '/attack-lab',
            cta: 'Run 10/10 Attack Lab',
            icon: ShieldAlert,
            proof: 'Expected result: 10/10 BLOCKED (100%).',
          },
          {
            title: 'Inspect Day-1+ Live ToS-Drift, Ablation Table & Cost Proof',
            desc: 'Review the 20 public SaaS/AI vendors + 10 freelance traps, the live ToS-Drift snapshot anchored to Bittensor Finney, the Per-Subnet Ablation Table proving zero redundant subnets, and the 98% cost savings vs centralized APIs.',
            href: '/benchmark',
            cta: 'Open Benchmark & Ablation',
            icon: BarChart3,
            proof: latest
              ? `Latest snapshot: ${latest.date} · ${latest.live_fetched}/20 live fetched · SN19 Finney #${latest.sn19_block_number?.toLocaleString('en-US') ?? 'N/A'}`
              : 'Live ToS-Drift snapshot stored under evidence/tos-drift/.',
          },
          {
            title: 'Verify any receipt cryptographically offline in your browser',
            desc: 'Paste any exported AuditReceipt JSON and source contract text. Web Crypto recomputes the RFC-8785 canonical SHA-256 and checks every clause character offset without contacting our server.',
            href: '/verify',
            cta: 'Open Offline Verifier',
            icon: CheckCircle2,
            proof: 'Tampering with even 1 character fails canonical SHA-256 immediately.',
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <article
              key={item.href}
              className="rounded-lg border border-rule bg-vellum p-5 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"
            >
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex items-center gap-2 text-ink font-semibold text-base">
                  <Icon className="h-4 w-4 text-emerald shrink-0" />
                  <span>{item.title}</span>
                </div>
                <p className="text-sm leading-relaxed text-muted">{item.desc}</p>
                <p className="font-mono text-[11px] text-emerald">{item.proof}</p>
              </div>
              <Link
                href={item.href}
                className="inline-flex items-center gap-1.5 shrink-0 self-start rounded-md bg-ink px-3.5 py-2 text-xs font-semibold text-vellum hover:bg-ink/90 transition-colors"
              >
                {item.cta}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </article>
          );
        })}
      </section>

      {/* Honest Subnet Readiness Matrix */}
      <section className="rounded-lg border border-rule bg-vellum overflow-hidden">
        <div className="border-b border-rule bg-paper px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-xl font-semibold text-ink">6+1 Bittensor Subnet Architecture (Zero-Card Base)</h2>
          <a
            href="/api/health"
            target="_blank"
            rel="noreferrer"
            className="font-mono text-xs text-emerald hover:underline"
          >
            Check live /api/health →
          </a>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-rule bg-paper/50 text-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">Subnet</th>
                <th className="px-4 py-2.5 font-medium">Orthogonal Role</th>
                <th className="px-4 py-2.5 font-medium">Default Zero-Card Mode</th>
                <th className="px-4 py-2.5 font-medium">Cost / Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              <tr>
                <td className="px-4 py-2.5 font-mono font-medium">SN28 SayGM</td>
                <td className="px-4 py-2.5 text-muted">Intel TDX TEE raw contract trap extractor</td>
                <td className="px-4 py-2.5"><ExecutionModeBadge mode={sn28Mode} /></td>
                <td className="px-4 py-2.5 font-mono text-[11px]">$1 free credit (no card)</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono font-medium">SN132 Kitani</td>
                <td className="px-4 py-2.5 text-muted">Uncensored redliner & 3-tone emails (scrubbed only)</td>
                <td className="px-4 py-2.5"><ExecutionModeBadge mode={sn132Mode} /></td>
                <td className="px-4 py-2.5 font-mono text-[11px]">$0 (200 req/day email)</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono font-medium">SN6 Numinous</td>
                <td className="px-4 py-2.5 text-muted">Corporate & subprocessor relationship graph</td>
                <td className="px-4 py-2.5"><ExecutionModeBadge mode={sn6.execution_mode} /></td>
                <td className="px-4 py-2.5 font-mono text-[11px]">$0 free keyless ({sn6.latency_ms}ms)</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono font-medium">SN45 AlphaRidge</td>
                <td className="px-4 py-2.5 text-muted">Miner-verified news & regulatory incident feed</td>
                <td className="px-4 py-2.5"><ExecutionModeBadge mode={sn45.execution_mode} /></td>
                <td className="px-4 py-2.5 font-mono text-[11px]">$0 free keyless ({sn45.latency_ms}ms)</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono font-medium">SN75 Hippius</td>
                <td className="px-4 py-2.5 text-muted">Immutable S3 proof & .docx vault</td>
                <td className="px-4 py-2.5"><ExecutionModeBadge mode={sn75Mode} /></td>
                <td className="px-4 py-2.5 font-mono text-[11px]">$1 prepaid USDC/TAO opt.</td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono font-medium">SN19 Blockmachine</td>
                <td className="px-4 py-2.5 text-muted">Finalized Bittensor Finney chain-time anchor</td>
                <td className="px-4 py-2.5"><ExecutionModeBadge mode={sn19.execution_mode} /></td>
                <td className="px-4 py-2.5 font-mono text-[11px]">
                  {sn19.data?.block_number ? `Finney #${sn19.data.block_number.toLocaleString('en-US')}` : `${sn19.latency_ms}ms`}
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5 font-mono font-medium">SN22 Desearch</td>
                <td className="px-4 py-2.5 text-muted">Plug-and-play #7 live Web & X vendor OSINT</td>
                <td className="px-4 py-2.5"><ExecutionModeBadge mode={sn22Mode} /></td>
                <td className="px-4 py-2.5 font-mono text-[11px]">Auto-activates 7/7 LIVE</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
