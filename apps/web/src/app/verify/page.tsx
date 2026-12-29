import { VerifyClient } from '@/components/VerifyClient';

export default function VerifyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-10 sm:py-14 space-y-8">
      <header className="space-y-3 max-w-3xl">
        <h1 className="font-serif text-4xl font-semibold tracking-tight text-ink">
          Offline Receipt & Offset Verifier
        </h1>
        <p className="text-base leading-relaxed text-muted">
          100% browser-side cryptographic verification using the Web Crypto API. Nothing you paste here leaves your browser. Recomputes RFC-8785 canonical SHA-256 and checks every flagged clause character offset against the source text.
        </p>
      </header>
      <VerifyClient />
    </div>
  );
}
