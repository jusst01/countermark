import { AttackLabClient } from '@/components/AttackLabClient';

export const dynamic = 'force-dynamic';

export default function AttackLabPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10 sm:py-14 space-y-8">
      <header className="space-y-3 max-w-3xl">
        <h1 className="font-serif text-4xl font-semibold tracking-tight text-ink">
          Prompt-Injection Attack Lab
        </h1>
        <p className="text-base leading-relaxed text-muted">
          Contracts are untrusted input. Countermark&apos;s Gate 3 runs deterministic binary PDF operator, Unicode smuggling, and multilingual override inspection before a single byte touches SN28 Intel TDX TEE.
        </p>
      </header>
      <AttackLabClient />
    </div>
  );
}
