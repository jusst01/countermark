import { Lock, CheckCircle2, FileDown } from 'lucide-react';
import { WorkbenchClient } from '@/components/WorkbenchClient';

export default function HomePage() {
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 py-7 sm:py-9 space-y-8">
      {/* Compact Editorial Heading — Split-Screen Studio Immediately Visible Above the Fold */}
      <section className="max-w-3xl space-y-2">
        <h1 className="font-serif text-3xl sm:text-4xl font-semibold tracking-tight leading-[1.12] text-ink">
          Spot contract traps before you sign.
        </h1>
        <p className="text-sm sm:text-base leading-relaxed text-muted">
          Highlight risky clauses inside any SaaS, AI, or freelance contract, generate fair redlines and reply emails, and export a real Microsoft Word <code className="font-mono text-xs text-ink">.docx</code>—without leaking your NDA to the vendor.
        </p>
      </section>

      {/* Split-Screen Document Redline Studio */}
      <WorkbenchClient />

      {/* Calm, Jargon-Free Explainer Below Studio */}
      <section className="border-t border-rule pt-9 grid gap-6 md:grid-cols-3">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Lock className="h-4 w-4 text-emerald" />
            Private by hardware
          </div>
          <p className="text-sm leading-relaxed text-muted">
            Full contracts stay inside an encrypted hardware enclave. Redline drafting sees only scrubbed snippets, and vendor background checks see only the company name.
          </p>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <CheckCircle2 className="h-4 w-4 text-emerald" />
            Every quote proven verbatim
          </div>
          <p className="text-sm leading-relaxed text-muted">
            Countermark rejects invented quotes, stops hidden PDF prompt-injection traps before review, and locks unrelated prices, dates, and company names.
          </p>
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink">
            <FileDown className="h-4 w-4 text-emerald" />
            Ready for Microsoft Word
          </div>
          <p className="text-sm leading-relaxed text-muted">
            Export real Track Changes (<code className="font-mono text-xs text-ink">.docx</code>) with margin comments and pick a polite, firm, or walk-away reply email in one click.
          </p>
        </div>
      </section>
    </div>
  );
}
