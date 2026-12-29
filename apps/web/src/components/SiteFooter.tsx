import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="border-t border-rule bg-vellum mt-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-7 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="space-y-1 max-w-2xl">
          <p className="text-sm font-medium text-ink">
            Countermark — Private Contract Redline Studio
          </p>
          <p className="text-xs leading-relaxed text-muted">
            Informational contract risk analysis, verbatim quote verification, and negotiation redline drafts only — not licensed legal advice or attorney-client representation. Built on Bittensor with honest per-subnet execution telemetry.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-muted">
          <Link href="/" className="hover:text-ink transition-colors">Review Contract</Link>
          <Link href="/benchmark" className="hover:text-ink transition-colors">Vendor Watch</Link>
          <Link href="/verify" className="hover:text-ink transition-colors">Verify Receipt</Link>
          <Link href="/attack-lab" className="hover:text-ink transition-colors">Attack Lab</Link>
          <Link href="/judge" className="hover:text-ink transition-colors">Judge Guide</Link>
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
