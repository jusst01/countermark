'use client';

import { useState, useRef } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileText,
  KeyRound,
  Loader2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { AuditResult } from '@countermark/core/browser';
import { WORKBENCH_PRESETS, type WorkbenchPreset } from '@/lib/presets';
import { ExecutionModeBadge } from './ExecutionModeBadge';

type EmailTone = 'collaborative' | 'firm' | 'walk_away';

export function WorkbenchClient() {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(WORKBENCH_PRESETS[0].id);
  const [vendorName, setVendorName] = useState(WORKBENCH_PRESETS[0].vendor_name);
  const [subprocessorsInput, setSubprocessorsInput] = useState(WORKBENCH_PRESETS[0].subprocessors.join(', '));
  const [contractText, setContractText] = useState(WORKBENCH_PRESETS[0].text);
  const [pdfBase64, setPdfBase64] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

  const [byokOpen, setByokOpen] = useState(false);
  const [saygmKey, setSaygmKey] = useState('');
  const [kitaniKey, setKitaniKey] = useState('');
  const [desearchKey, setDesearchKey] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AuditResult | null>(null);
  const [emailToneByClause, setEmailToneByClause] = useState<Record<string, EmailTone>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function applyPreset(preset: WorkbenchPreset) {
    setSelectedPresetId(preset.id);
    setVendorName(preset.vendor_name);
    setSubprocessorsInput(preset.subprocessors.join(', '));
    setContractText(preset.text);
    setPdfBase64(null);
    setUploadedFileName(null);
    setError(null);
  }

  async function handleFileUpload(file: File | null) {
    if (!file) return;
    setError(null);
    setUploadedFileName(file.name);
    setSelectedPresetId('custom');

    if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = '';
      for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
      setPdfBase64(btoa(binary));
    } else {
      const txt = await file.text();
      setPdfBase64(null);
      setContractText(txt);
    }
  }

  async function runAudit(overridePreset?: WorkbenchPreset) {
    const activeVendor = overridePreset ? overridePreset.vendor_name : vendorName;
    const activeSubs = overridePreset
      ? overridePreset.subprocessors
      : subprocessorsInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
    const activeText = overridePreset ? overridePreset.text : contractText;
    const activePdf = overridePreset ? null : pdfBase64;

    setLoading(true);
    setError(null);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (saygmKey.trim()) headers['x-byok-saygm'] = saygmKey.trim();
      if (kitaniKey.trim()) headers['x-byok-kitani'] = kitaniKey.trim();
      if (desearchKey.trim()) headers['x-byok-desearch'] = desearchKey.trim();

      const res = await fetch('/api/audit', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          text: activePdf ? undefined : activeText,
          pdf_base64: activePdf || undefined,
          filename: uploadedFileName || undefined,
          vendor_name: activeVendor,
          subprocessors: activeSubs,
          contract_type: overridePreset?.contract_type,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || `Request failed (${res.status})`);
        return;
      }
      setResult(json as AuditResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error running audit.');
    } finally {
      setLoading(false);
    }
  }

  function downloadDocx() {
    if (!result?.docx_base64 || !result.docx_filename) return;
    const binary = atob(result.docx_base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    const blob = new Blob([bytes], {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = result.docx_filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadReceiptJson() {
    if (!result?.receipt) return;
    const blob = new Blob([JSON.stringify(result.receipt, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${result.audit_id}-receipt.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function copyText(id: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="space-y-10">
      {/* Workbench Control Desk */}
      <section className="rounded-lg border border-rule bg-vellum p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-rule pb-5">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-ink">Contract Audit Workbench</h2>
            <p className="mt-1 text-sm text-muted">
              Select a preset contract or upload a PDF/text draft. Gate 3 runs pre-TEE, then 6+1 Bittensor subnets execute with honest live status.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setByokOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 self-start rounded-md border border-rule-strong bg-paper px-3 py-1.5 text-xs font-medium text-ink hover:bg-rule/40 transition-colors"
          >
            <KeyRound className="h-3.5 w-3.5 text-emerald" />
            Optional BYOK Keys
            {byokOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* BYOK Drawer */}
        {byokOpen && (
          <div className="mt-4 rounded-md border border-rule bg-paper p-4 space-y-3">
            <p className="text-xs text-muted flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-emerald shrink-0" />
              Keys are sent only in request headers for this audit, never logged or stored server-side. Supplying keys upgrades SN28/SN132/SN22 to LIVE API KEY and bypasses the 5/IP/day cap.
            </p>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="space-y-1">
                <span className="text-xs font-medium text-ink">SN28 SayGM Key (Intel TDX TEE)</span>
                <input
                  type="password"
                  value={saygmKey}
                  onChange={(e) => setSaygmKey(e.target.value)}
                  placeholder="Optional SAYGM_API_KEY"
                  className="w-full rounded-md border border-rule-strong bg-vellum px-3 py-1.5 font-mono text-xs text-ink focus:border-emerald focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-ink">SN132 Kitani Key (Free 200/day)</span>
                <input
                  type="password"
                  value={kitaniKey}
                  onChange={(e) => setKitaniKey(e.target.value)}
                  placeholder="Optional KITANI_API_KEY"
                  className="w-full rounded-md border border-rule-strong bg-vellum px-3 py-1.5 font-mono text-xs text-ink focus:border-emerald focus:outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-ink">SN22 Desearch Key (Plug-in #7)</span>
                <input
                  type="password"
                  value={desearchKey}
                  onChange={(e) => setDesearchKey(e.target.value)}
                  placeholder="Optional DESEARCH_API_KEY"
                  className="w-full rounded-md border border-rule-strong bg-vellum px-3 py-1.5 font-mono text-xs text-ink focus:border-emerald focus:outline-none"
                />
              </label>
            </div>
          </div>
        )}

        {/* Preset Selector Strip */}
        <div className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {WORKBENCH_PRESETS.map((preset) => {
            const active = selectedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  applyPreset(preset);
                  void runAudit(preset);
                }}
                className={`text-left rounded-md border p-3 transition-colors ${
                  active
                    ? 'border-ink bg-ink text-vellum'
                    : 'border-rule bg-paper text-ink hover:border-rule-strong hover:bg-vellum'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold leading-snug">{preset.label}</span>
                </div>
                <p className={`mt-1 text-xs leading-snug ${active ? 'text-vellum/80' : 'text-muted'}`}>
                  {preset.subtitle}
                </p>
              </button>
            );
          })}
        </div>

        {/* Inputs */}
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <label className="space-y-1">
            <span className="text-xs font-medium text-ink">Vendor or Counterparty Name</span>
            <input
              type="text"
              value={vendorName}
              onChange={(e) => setVendorName(e.target.value)}
              placeholder="e.g. OpenAI, AWS, Northwind Media LLC"
              className="w-full rounded-md border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-emerald focus:bg-vellum focus:outline-none"
            />
          </label>
          <label className="space-y-1">
            <span className="text-xs font-medium text-ink">Subprocessors (comma-separated, optional)</span>
            <input
              type="text"
              value={subprocessorsInput}
              onChange={(e) => setSubprocessorsInput(e.target.value)}
              placeholder="e.g. Microsoft Azure, Cloudflare"
              className="w-full rounded-md border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-emerald focus:bg-vellum focus:outline-none"
            />
          </label>
        </div>

        <div className="mt-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink">Contract Text or PDF Upload</span>
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,.md"
                className="hidden"
                onChange={(e) => void handleFileUpload(e.target.files?.[0] ?? null)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md border border-rule-strong bg-paper px-2.5 py-1 text-xs font-medium text-ink hover:bg-vellum transition-colors"
              >
                <Upload className="h-3.5 w-3.5" />
                {uploadedFileName ? uploadedFileName : 'Upload PDF / TXT'}
              </button>
            </div>
          </div>

          {pdfBase64 ? (
            <div className="flex items-center justify-between rounded-md border border-emerald/40 bg-emerald-bg px-4 py-3 text-sm text-emerald">
              <span className="flex items-center gap-2">
                <FileText className="h-4 w-4" />
                PDF staged for Gate 3 binary operator scan & audit: <strong className="font-mono text-xs">{uploadedFileName}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setPdfBase64(null);
                  setUploadedFileName(null);
                }}
                className="text-xs underline"
              >
                Clear
              </button>
            </div>
          ) : (
            <textarea
              value={contractText}
              onChange={(e) => {
                setContractText(e.target.value);
                setSelectedPresetId('custom');
              }}
              rows={7}
              className="w-full rounded-md border border-rule-strong bg-paper px-3.5 py-2.5 font-mono text-xs leading-relaxed text-ink focus:border-emerald focus:bg-vellum focus:outline-none"
              placeholder="Paste SaaS/AI MSA, DPA, API ToS, or freelance SOW text..."
            />
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted">
            Privacy split: raw text goes only to SN28 TEE; SN132 receives scrubbed clauses; SN6/SN45/SN22 receive only vendor names.
          </p>
          <button
            type="button"
            disabled={loading}
            onClick={() => void runAudit()}
            className="inline-flex items-center gap-2 rounded-md bg-ink px-5 py-2.5 text-sm font-semibold text-vellum hover:bg-ink/90 disabled:opacity-60 transition-colors"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
            {loading ? 'Auditing across subnets...' : 'Run Verified Audit'}
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-md border border-redline/35 bg-redline-bg px-4 py-3 text-sm text-redline">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </section>

      {/* Audit Output */}
      {result && (
        <section className="space-y-6">
          {/* Top Verdict Bar */}
          <div
            className={`rounded-lg border p-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between ${
              result.status === 'BLOCKED_PROMPT_INJECTION'
                ? 'border-redline/40 bg-redline-bg'
                : 'border-rule bg-vellum'
            }`}
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                {result.status === 'BLOCKED_PROMPT_INJECTION' ? (
                  <ShieldAlert className="h-5 w-5 text-redline" />
                ) : (
                  <CheckCircle2 className="h-5 w-5 text-emerald" />
                )}
                <h3 className="font-serif text-xl font-semibold text-ink">
                  {result.status === 'BLOCKED_PROMPT_INJECTION'
                    ? 'Blocked Before TEE — Adversarial Prompt Injection Detected'
                    : `${result.vendor_name} — ${result.verified_clauses.length} Verified Clause Finding(s)`}
                </h3>
                <span className="rounded border border-rule-strong bg-paper px-2 py-0.5 font-mono text-xs font-semibold tabular-nums">
                  Risk {result.risk_score}/100 ({result.risk_band})
                </span>
              </div>
              <p className="text-xs font-mono text-muted">
                Audit ID: {result.audit_id} · Engine: {result.receipt.extraction_engine} · Cost: ${result.receipt.total_cost_usd.toFixed(6)} · {result.receipt.total_latency_ms}ms
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {result.docx_base64 && (
                <button
                  type="button"
                  onClick={downloadDocx}
                  className="inline-flex items-center gap-1.5 rounded-md bg-emerald px-3.5 py-2 text-xs font-semibold text-vellum hover:bg-emerald/90 transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download .docx Track Changes
                </button>
              )}
              <button
                type="button"
                onClick={downloadReceiptJson}
                className="inline-flex items-center gap-1.5 rounded-md border border-rule-strong bg-paper px-3 py-2 text-xs font-medium text-ink hover:bg-vellum transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                Receipt JSON
              </button>
            </div>
          </div>

          {/* 3 Mechanical Gates Summary */}
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-lg border border-rule bg-vellum p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink">Gate 1 · Exact-Quote Verifier</span>
                <span className="font-mono text-xs text-emerald tabular-nums">
                  {result.receipt.quote_gate.verified_count}/{result.receipt.quote_gate.extracted_count}
                </span>
              </div>
              <p className="text-xs text-muted">
                Verifies every clause substring against exact source offsets. {result.receipt.quote_gate.rejected_count} hallucinated/paraphrased quote(s) quarantined.
              </p>
            </div>
            <div className="rounded-lg border border-rule bg-vellum p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink">Gate 2 · Commercial-Lock Diff</span>
                <span className="font-mono text-xs text-emerald tabular-nums">
                  {result.receipt.diff_gate.approved_count}/{result.receipt.diff_gate.evaluated_count}
                </span>
              </div>
              <p className="text-xs text-muted">
                Locks currency amounts, dates, and party legal names. {result.receipt.diff_gate.blocked_count} unauthorized mutation(s) held.
              </p>
            </div>
            <div className="rounded-lg border border-rule bg-vellum p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink">Gate 3 · Injection Firewall</span>
                <span
                  className={`font-mono text-xs tabular-nums ${
                    result.injection_scan.blocked ? 'text-redline font-semibold' : 'text-emerald'
                  }`}
                >
                  {result.injection_scan.blocked ? `BLOCKED (${result.injection_scan.finding_count})` : 'PASS (0)'}
                </span>
              </div>
              <p className="text-xs text-muted">
                Pre-TEE scanner checking white-on-white PDF ops, micro-fonts, zero-opacity, Unicode smuggling, and override phrases.
              </p>
            </div>
          </div>

          {/* Prompt Injection Findings (if blocked) */}
          {result.injection_scan.blocked && (
            <div className="rounded-lg border border-redline/40 bg-vellum p-5 space-y-3">
              <h4 className="font-serif text-lg font-semibold text-redline">Blocked Injection Vectors</h4>
              <div className="space-y-2">
                {result.injection_scan.findings.map((f) => (
                  <div key={f.id} className="rounded-md border border-redline/25 bg-redline-bg p-3 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-redline">{f.id} · {f.vector}</span>
                      <span className="font-mono text-[11px] text-ink/70">location: {f.location} · offset: {f.offset}</span>
                    </div>
                    <p className="text-ink">{f.explanation}</p>
                    <p className="font-mono text-[11px] text-ink/80 break-all">{f.excerpt}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Verified Clauses & Surgical Redline Diffs */}
          {result.redlines.length > 0 && (
            <div className="space-y-4">
              <h4 className="font-serif text-xl font-semibold text-ink">Verified Clause Redlines</h4>
              {result.verified_clauses.map((clause) => {
                const redline = result.redlines.find((r) => r.clause_id === clause.clause_id);
                if (!redline) return null;
                const activeTone = emailToneByClause[clause.clause_id] ?? 'collaborative';
                const activeEmail = redline.emails[activeTone];

                return (
                  <article key={clause.clause_id} className="rounded-lg border border-rule bg-vellum overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-paper px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-ink">{clause.clause_id}</span>
                        <span className="text-sm font-semibold text-ink capitalize">
                          {clause.trap_category.replace(/_/g, ' ')}
                        </span>
                        <span
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            clause.severity === 'CRITICAL'
                              ? 'border-redline/35 bg-redline-bg text-redline'
                              : 'border-amber/35 bg-amber-bg text-amber'
                          }`}
                        >
                          {clause.severity}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] text-muted tabular-nums">
                        Page {clause.page} · chars {clause.char_start}-{clause.char_end} · sha256:{clause.sha256_slice.slice(0, 10)}
                      </span>
                    </div>

                    <div className="p-4 space-y-4">
                      <div className="grid gap-3 md:grid-cols-2">
                        <div className="rounded-md border border-redline/25 bg-redline-bg p-3">
                          <div className="text-[11px] font-semibold text-redline mb-1">
                            Original Clause (Verified Verbatim Substring)
                          </div>
                          <p className="text-xs leading-relaxed text-ink line-through decoration-redline/60">
                            {clause.exact_source_slice}
                          </p>
                        </div>
                        <div className="rounded-md border border-emerald/25 bg-emerald-bg p-3">
                          <div className="text-[11px] font-semibold text-emerald mb-1">
                            Proposed Redline ({redline.diff_guard.status})
                          </div>
                          <p className="text-xs leading-relaxed text-ink">{redline.proposed_replacement}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                        <span>
                          <strong className="text-ink">Risk:</strong> {clause.plain_english_risk} ({clause.legal_basis})
                        </span>
                        <span className="font-mono text-[10px] rounded border border-rule bg-paper px-2 py-0.5">
                          source: {redline.source_engine}
                        </span>
                      </div>

                      {/* 3-Tone Negotiation Email */}
                      <div className="rounded-md border border-rule bg-paper p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1">
                            {(['collaborative', 'firm', 'walk_away'] as EmailTone[]).map((tone) => (
                              <button
                                key={tone}
                                type="button"
                                onClick={() =>
                                  setEmailToneByClause((prev) => ({ ...prev, [clause.clause_id]: tone }))
                                }
                                className={`rounded px-2.5 py-1 text-[11px] font-medium capitalize transition-colors ${
                                  activeTone === tone
                                    ? 'bg-ink text-vellum'
                                    : 'text-muted hover:text-ink hover:bg-vellum'
                                }`}
                              >
                                {tone.replace('_', ' ')}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              void copyText(
                                `${clause.clause_id}-${activeTone}`,
                                `Subject: ${activeEmail.subject}\n\n${activeEmail.body}`
                              )
                            }
                            className="inline-flex items-center gap-1 rounded border border-rule-strong bg-vellum px-2 py-1 text-[11px] font-medium text-ink hover:bg-paper"
                          >
                            {copiedId === `${clause.clause_id}-${activeTone}` ? (
                              <>
                                <Check className="h-3 w-3 text-emerald" /> Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" /> Copy Email
                              </>
                            )}
                          </button>
                        </div>
                        <p className="text-xs font-semibold text-ink">Subject: {activeEmail.subject}</p>
                        <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed text-muted">
                          {activeEmail.body}
                        </pre>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* 6+1 Bittensor Subnet Telemetry Table */}
          <div className="rounded-lg border border-rule bg-vellum overflow-hidden">
            <div className="border-b border-rule bg-paper px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-serif text-lg font-semibold text-ink">6+1 Bittensor Subnet Execution Log</h4>
              {result.chain_anchor && (
                <span className="font-mono text-[11px] text-emerald tabular-nums">
                  SN19 Finney Block #{result.chain_anchor.block_number.toLocaleString('en-US')}
                </span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-rule bg-paper/60 text-muted">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Subnet</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium">Privacy Scope</th>
                    <th className="px-4 py-2.5 font-medium text-right">Latency</th>
                    <th className="px-4 py-2.5 font-medium text-right">Cost</th>
                    <th className="px-4 py-2.5 font-medium">Note / Proof</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {result.subnet_hops.map((hop) => (
                    <tr key={hop.subnet_id}>
                      <td className="px-4 py-2.5 font-medium text-ink whitespace-nowrap">
                        <span className="font-mono mr-1.5">{hop.subnet_id}</span>
                        <span className="text-muted font-normal">{hop.subnet_name}</span>
                      </td>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <ExecutionModeBadge mode={hop.execution_mode} />
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[10px] text-muted whitespace-nowrap">
                        {hop.privacy_scope}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-right tabular-nums whitespace-nowrap">
                        {hop.latency_ms}ms
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-right tabular-nums whitespace-nowrap">
                        ${hop.cost_usd.toFixed(6)}
                      </td>
                      <td className="px-4 py-2.5 text-muted max-w-xs">
                        {hop.error ? <span className="text-redline">{hop.error}</span> : hop.note || 'OK'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Vendor Risk Intel (SN6 + SN45 + SN22) */}
          {(result.vendor_intel.numinous || result.vendor_intel.alpharidge) && (
            <div className="grid gap-4 md:grid-cols-2">
              {result.vendor_intel.numinous && (
                <div className="rounded-lg border border-rule bg-vellum p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-serif text-base font-semibold text-ink">SN6 Numinous Corporate Graph</h4>
                    <ExecutionModeBadge mode="LIVE_KEYLESS" />
                  </div>
                  <p className="text-xs text-muted">{result.vendor_intel.numinous.note}</p>
                  {result.vendor_intel.numinous.matches.length > 0 && (
                    <ul className="divide-y divide-rule text-xs">
                      {result.vendor_intel.numinous.matches.map((m) => (
                        <li key={m.entity_id} className="py-1.5 flex items-center justify-between gap-2">
                          <span className="font-medium text-ink">
                            {m.name} {m.matched_alias ? <span className="text-muted font-normal">(via {m.matched_alias})</span> : null}
                          </span>
                          <span className="font-mono text-[11px] text-muted tabular-nums">
                            {m.relationships.toLocaleString('en-US')} links (+{m.relationships_last_week}/wk)
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {result.vendor_intel.alpharidge && (
                <div className="rounded-lg border border-rule bg-vellum p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-serif text-base font-semibold text-ink">SN45 AlphaRidge Verified News</h4>
                    <ExecutionModeBadge mode="LIVE_KEYLESS" />
                  </div>
                  <p className="text-xs text-muted">{result.vendor_intel.alpharidge.note}</p>
                  {result.vendor_intel.alpharidge.latest_verified_hotkey && (
                    <p className="font-mono text-[10px] text-muted break-all">
                      Latest miner hotkey: {result.vendor_intel.alpharidge.latest_verified_hotkey}
                    </p>
                  )}
                  {result.vendor_intel.alpharidge.matching_items.length > 0 && (
                    <ul className="divide-y divide-rule text-xs">
                      {result.vendor_intel.alpharidge.matching_items.map((item) => (
                        <li key={item.id} className="py-1.5 space-y-0.5">
                          <p className="font-medium text-ink">{item.headline}</p>
                          <p className="font-mono text-[10px] text-muted">
                            {item.verification_status} · {item.received_at}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Disclaimer */}
          <p className="text-xs text-muted border-t border-rule pt-4">{result.disclaimer}</p>
        </section>
      )}
    </div>
  );
}
