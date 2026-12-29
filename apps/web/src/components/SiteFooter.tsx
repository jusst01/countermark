import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="border-t border-rule bg-vellum mt-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1 max-w-2xl">
          <p className="text-sm font-medium text-ink">
            Countermark — 2026 Bittensor Global Hackathon (Track 3: Build with Bittensor Subnets)
          </p>
          <p className="text-xs leading-relaxed text-muted">
            Informational contract risk analysis, mechanical quote verification, and negotiation redline drafts only — not licensed legal advice or attorney-client representation. Every subnet hop displays its live execution status honestly without fabricated responses.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-muted">
          <Link href="/judge" className="hover:text-ink transition-colors">Judge Path</Link>
          <Link href="/attack-lab" className="hover:text-ink transition-colors">Attack Lab</Link>
          <Link href="/benchmark" className="hover:text-ink transition-colors">Benchmark</Link>
          <Link href="/verify" className="hover:text-ink transition-colors">Verify Receipt</Link>
          <a
            href="/api/health"
            className="font-mono text-[11px] hover:text-ink transition-colors"
            target="_blank"
            rel="noreferrer"
          >
            /api/health
          </a>
        </div>
      </div>
    </footer>
  );
}
