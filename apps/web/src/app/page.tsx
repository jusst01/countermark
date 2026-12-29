import Link from 'next/link';
import { ArrowRight, Lock, ShieldCheck, FileDiff } from 'lucide-react';
import { WorkbenchClient } from '@/components/WorkbenchClient';

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-14 space-y-12">
      {/* Editorial Hero */}
      <section className="space-y-6 max-w-3xl">
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.08] text-ink">
          Redline vendor and freelance contracts without leaking them to the vendor.
        </h1>
        <p className="text-base sm:text-lg leading-relaxed text-muted max-w-2xl">
          Upload a SaaS/AI MSA, DPA, API ToS, or client SOW. Countermark splits execution across 6+1 orthogonal Bittensor subnets—Intel TDX TEE extraction, scrubbed uncensored redlines, corporate and news risk graphs—proves every clause by exact character offset, blocks hidden prompt injections, and exports a real Word Track-Changes <code className="font-mono text-sm text-ink">.docx</code>.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Link
            href="/judge"
            className="inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2.5 text-sm font-semibold text-vellum hover:bg-ink/90 transition-colors"
          >
            Open 30s Judge Path
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/attack-lab"
            className="inline-flex items-center gap-2 rounded-md border border-rule-strong bg-vellum px-4 py-2.5 text-sm font-medium text-ink hover:bg-paper transition-colors"
          >
            Test 10/10 Attack Lab
          </Link>
          <Link
            href="/benchmark"
            className="inline-flex items-center gap-2 rounded-md border border-rule-strong bg-vellum px-4 py-2.5 text-sm font-medium text-ink hover:bg-paper transition-colors"
          >
            View Live ToS-Drift
          </Link>
        </div>
      </section>

      {/* Live Workbench */}
      <WorkbenchClient />

      {/* Privacy-Split Architecture Summary */}
      <section className="border-t border-rule pt-10 grid gap-6 md:grid-cols-3">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-ink font-semibold text-sm">
            <Lock className="h-4 w-4 text-emerald" />
            Solves the OpenAI Privacy Paradox
          </div>
          <p className="text-sm leading-relaxed text-muted">
            Pasting an NDA or enterprise DPA into ChatGPT or Claude exposes it to centralized retention—often the exact vendor whose paper you are auditing. Raw text stays strictly inside SN28 SayGM Intel TDX TEE.
          </p>
        </div>
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-ink font-semibold text-sm">
            <ShieldCheck className="h-4 w-4 text-emerald" />
            Three Deterministic Gates
          </div>
          <p className="text-sm leading-relaxed text-muted">
            No LLM output is trusted blindly. Exact-Quote Verifier proves character offsets, Commercial-Lock Diff Guard blocks silent fee or party edits, and the Injection Firewall halts poisoned PDFs pre-TEE.
          </p>
        </div>
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-ink font-semibold text-sm">
            <FileDiff className="h-4 w-4 text-emerald" />
            Ready-to-Send Artifact
          </div>
          <p className="text-sm leading-relaxed text-muted">
            Export real OOXML <code className="font-mono text-xs text-ink">&lt;w:del&gt;</code>/<code className="font-mono text-xs text-ink">&lt;w:ins&gt;</code> Track-Changes <code className="font-mono text-xs text-ink">.docx</code> files compatible with Word, LibreOffice, and Google Docs—plus 3-tone negotiation emails and an RFC-8785 proof receipt.
          </p>
        </div>
      </section>
    </div>
  );
}
