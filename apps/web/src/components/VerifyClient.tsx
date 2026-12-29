'use client';

import { useState } from 'react';
import { CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { verifyReceiptInBrowser, type AuditReceipt, type BrowserReceiptCheck } from '@countermark/core/browser';

export function VerifyClient() {
  const [receiptRaw, setReceiptRaw] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [check, setCheck] = useState<BrowserReceiptCheck | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleVerify() {
    setError(null);
    setCheck(null);
    try {
      const parsed = JSON.parse(receiptRaw) as AuditReceipt;
      const res = await verifyReceiptInBrowser(parsed, sourceText || undefined);
      setCheck(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid JSON receipt.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-rule bg-vellum p-5 space-y-4">
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-ink">AuditReceipt JSON (exported from Workbench)</span>
          <textarea
            rows={10}
            value={receiptRaw}
            onChange={(e) => setReceiptRaw(e.target.value)}
            placeholder='{"schema_version":"countermark-receipt-v1","audit_id":"cm-...","canonical_sha256":"..."}'
            className="w-full rounded-md border border-rule-strong bg-paper px-3.5 py-2.5 font-mono text-xs text-ink focus:border-emerald focus:bg-vellum focus:outline-none"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-ink">
            Original Contract Text (optional — verifies document SHA-256 & every clause offset)
          </span>
          <textarea
            rows={6}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="Paste exact source text to verify document hash and every verified_clauses[i] slice hash..."
            className="w-full rounded-md border border-rule-strong bg-paper px-3.5 py-2.5 font-mono text-xs text-ink focus:border-emerald focus:bg-vellum focus:outline-none"
          />
        </label>

        <button
          type="button"
          onClick={() => void handleVerify()}
          className="inline-flex items-center gap-2 rounded-md bg-ink px-5 py-2.5 text-sm font-semibold text-vellum hover:bg-ink/90 transition-colors"
        >
          <ShieldCheck className="h-4 w-4" />
          Verify Offline in Browser
        </button>

        {error && (
          <div className="rounded-md border border-redline/35 bg-redline-bg p-3 text-xs text-redline">
            {error}
          </div>
        )}
      </div>

      {check && (
        <div
          className={`rounded-lg border p-5 space-y-3 ${
            check.valid
              ? 'border-emerald/40 bg-emerald-bg'
              : 'border-redline/40 bg-redline-bg'
          }`}
        >
          <div className="flex items-center gap-2">
            {check.valid ? (
              <CheckCircle2 className="h-5 w-5 text-emerald" />
            ) : (
              <ShieldAlert className="h-5 w-5 text-redline" />
            )}
            <h2 className="font-serif text-xl font-semibold text-ink">
              {check.valid ? 'Receipt Verified — Untampered' : 'Verification Failed — Hash or Offset Mismatch'}
            </h2>
          </div>

          <div className="space-y-1 font-mono text-[11px] text-ink break-all">
            <p>Expected SHA-256: {check.expected_hash}</p>
            <p>Recomputed SHA-256: {check.recomputed_hash}</p>
            {check.document_hash_matches !== undefined && (
              <p>Document SHA-256 Match: {check.document_hash_matches ? 'PASS' : 'FAIL'}</p>
            )}
          </div>

          {check.clause_checks.length > 0 && (
            <ul className="divide-y divide-rule text-xs font-mono">
              {check.clause_checks.map((cc) => (
                <li key={cc.clause_id} className="py-1.5 flex items-center justify-between">
                  <span>{cc.clause_id}</span>
                  <span className={cc.offset_ok && cc.slice_hash_ok ? 'text-emerald' : 'text-redline'}>
                    offset:{cc.offset_ok ? 'OK' : 'FAIL'} · slice:{cc.slice_hash_ok ? 'OK' : 'FAIL'}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {check.errors.length > 0 && (
            <ul className="text-xs text-redline list-disc pl-5 space-y-0.5">
              {check.errors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
