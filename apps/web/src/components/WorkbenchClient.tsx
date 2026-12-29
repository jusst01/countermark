'use client';

import { useState, useRef, useMemo } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Edit3,
  FileText,
  KeyRound,
  Loader2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { AuditResult, VerifiedClause } from '@countermark/core/browser';
import { WORKBENCH_PRESETS, type WorkbenchPreset } from '@/lib/presets';
import { CONTRACT_TYPE_LABELS, SEVERITY_HUMAN_LABELS, getClauseTitle } from '@/lib/clause-labels';
import { ExecutionModeBadge } from './ExecutionModeBadge';

type EmailTone = 'collaborative' | 'firm' | 'walk_away';

const TONE_LABELS: Record<EmailTone, string> = {
  collaborative: 'Polite',
  firm: 'Firm',
  walk_away: 'Walk Away',
};

interface TextSegment {
  kind: 'plain' | 'clause';
  text: string;
  clause?: VerifiedClause;
}

function buildAnnotatedSegments(sourceText: string, clauses: VerifiedClause[]): TextSegment[] {
  if (!sourceText) return [];
  const valid = [...clauses]
    .filter((c) => c.char_start >= 0 && c.char_end <= sourceText.length && c.char_end > c.char_start)
    .sort((a, b) => a.char_start - b.char_start);

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const clause of valid) {
    if (clause.char_start < cursor) continue; // skip overlapping slice safely
    if (clause.char_start > cursor) {
      segments.push({ kind: 'plain', text: sourceText.slice(cursor, clause.char_start) });
    }
    segments.push({
      kind: 'clause',
      text: sourceText.slice(clause.char_start, clause.char_end),
      clause,
    });
    cursor = clause.char_end;
  }

  if (cursor < sourceText.length) {
    segments.push({ kind: 'plain', text: sourceText.slice(cursor) });
  }

  return segments;
}

export function WorkbenchClient() {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(WORKBENCH_PRESETS[0].id);
  const [vendorName, setVendorName] = useState(WORKBENCH_PRESETS[0].vendor_name);
  const [subprocessorsInput, setSubprocessorsInput] = useState(WORKBENCH_PRESETS[0].subprocessors.join(', '));
  const [contractText, setContractText] = useState(WORKBENCH_PRESETS[0].text);
  const [pdfBase64, setPdfBase64] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [byokOpen, setByokOpen] = useState(false);
  const [proofOpen, setProofOpen] = useState(false);

  const [saygmKey, setSaygmKey] = useState('');
  const [kitaniKey, setKitaniKey] = useState('');
  const [desearchKey, setDesearchKey] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AuditResult | null>(null);
  const [activeClauseId, setActiveClauseId] = useState<string | null>(null);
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
    setActiveClauseId(null);
    setResult(null);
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
      setIsEditing(false);
      await runAudit({
        vendorOverride: vendorName,
        pdfOverride: btoa(binary),
        filenameOverride: file.name,
      });
    } else {
      const txt = await file.text();
      setPdfBase64(null);
      setContractText(txt);
      setIsEditing(false);
      await runAudit({
        vendorOverride: vendorName,
        textOverride: txt,
        filenameOverride: file.name,
      });
    }
  }

  async function runAudit(opts?: {
    preset?: WorkbenchPreset;
    vendorOverride?: string;
    textOverride?: string;
    pdfOverride?: string | null;
    filenameOverride?: string;
  }) {
    const preset = opts?.preset;
    const activeVendor = preset ? preset.vendor_name : (opts?.vendorOverride ?? vendorName);
    const activeSubs = preset
      ? preset.subprocessors
      : subprocessorsInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
    const activePdf = preset ? null : (opts?.pdfOverride !== undefined ? opts.pdfOverride : pdfBase64);
    const activeText = preset ? preset.text : (opts?.textOverride ?? contractText);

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
          filename: opts?.filenameOverride || uploadedFileName || undefined,
          vendor_name: activeVendor,
          subprocessors: activeSubs,
          contract_type: preset?.contract_type,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || `Request failed (${res.status})`);
        return;
      }
      const audit = json as AuditResult;
      setResult(audit);
      setIsEditing(false);
      setActiveClauseId(audit.verified_clauses[0]?.clause_id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error running audit.');
    } finally {
      setLoading(false);
    }
  }

  // Keep initial page load lightweight (no auto POST /api/audit on mount / bounce).
  // Users trigger live review in 1 click via the button, any preset pill, or file upload.

  function focusClause(clauseId: string, scrollTarget: 'paper' | 'card') {
    setActiveClauseId(clauseId);
    const targetId = scrollTarget === 'paper' ? `paper-clause-${clauseId}` : `card-clause-${clauseId}`;
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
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

  const annotatedSegments = useMemo(() => {
    if (!result || result.status === 'BLOCKED_PROMPT_INJECTION') return [];
    return buildAnnotatedSegments(result.source_text, result.verified_clauses);
  }, [result]);

  const activeDocLabel = result
    ? CONTRACT_TYPE_LABELS[result.contract_type] ?? 'Commercial Agreement'
    : 'Commercial Agreement';

  return (
    <div className="space-y-5">
      {/* Compact Studio Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {WORKBENCH_PRESETS.map((preset) => {
            const active = selectedPresetId === preset.id;
            const isAttack = preset.id === 'attack-trap';
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  applyPreset(preset);
                  void runAudit({ preset });
                }}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? isAttack
                      ? 'border-redline bg-redline text-vellum'
                      : 'border-ink bg-ink text-vellum'
                    : isAttack
                      ? 'border-redline/30 bg-vellum text-redline hover:bg-redline-bg/50'
                      : 'border-rule-strong bg-vellum text-ink hover:bg-paper'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            className="inline-flex items-center gap-1.5 rounded-md border border-rule-strong bg-vellum px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper transition-colors"
          >
            <Upload className="h-3.5 w-3.5 text-emerald" />
            {uploadedFileName ? 'Replace PDF/TXT' : 'Upload PDF / TXT'}
          </button>
          <button
            type="button"
            onClick={() => setIsEditing((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
              isEditing
                ? 'border-ink bg-ink text-vellum'
                : 'border-rule-strong bg-vellum text-ink hover:bg-paper'
            }`}
          >
            <Edit3 className="h-3.5 w-3.5" />
            {isEditing ? 'View Highlights' : 'Paste / Edit'}
          </button>
          <button
            type="button"
            onClick={() => setByokOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-md border border-rule bg-vellum px-2.5 py-1.5 text-xs font-medium text-muted hover:text-ink transition-colors"
            title="Optional bring-your-own Bittensor subnet API keys"
          >
            <KeyRound className="h-3.5 w-3.5" />
            API Keys
          </button>
        </div>
      </div>

      {/* Collapsible BYOK Drawer */}
      {byokOpen && (
        <div className="rounded-lg border border-rule bg-vellum p-4 space-y-3">
          <p className="text-xs text-muted flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-emerald shrink-0" />
            Optional: keys travel only in request headers for this review and are never logged or stored. Supplying keys upgrades SN28/SN132/SN22 to live API mode.
          </p>
          <div className="grid gap-3 md:grid-cols-3">
            <label className="space-y-1">
              <span className="text-xs font-medium text-ink">SN28 SayGM (Intel TDX TEE)</span>
              <input
                type="password"
                value={saygmKey}
                onChange={(e) => setSaygmKey(e.target.value)}
                placeholder="SAYGM_API_KEY"
                className="w-full rounded-md border border-rule-strong bg-paper px-3 py-1.5 font-mono text-xs text-ink focus:border-emerald focus:bg-vellum focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-ink">SN132 Kitani (Uncensored)</span>
              <input
                type="password"
                value={kitaniKey}
                onChange={(e) => setKitaniKey(e.target.value)}
                placeholder="KITANI_API_KEY"
                className="w-full rounded-md border border-rule-strong bg-paper px-3 py-1.5 font-mono text-xs text-ink focus:border-emerald focus:bg-vellum focus:outline-none"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-ink">SN22 Desearch (Web & X)</span>
              <input
                type="password"
                value={desearchKey}
                onChange={(e) => setDesearchKey(e.target.value)}
                placeholder="DESEARCH_API_KEY"
                className="w-full rounded-md border border-rule-strong bg-paper px-3 py-1.5 font-mono text-xs text-ink focus:border-emerald focus:bg-vellum focus:outline-none"
              />
            </label>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-redline/35 bg-redline-bg px-4 py-3 text-sm text-redline">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Split-Screen Document Redline Studio */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN (7/12): The Contract Paper Sheet */}
        <section className="lg:col-span-7 rounded-xl border border-rule bg-vellum contract-sheet overflow-hidden">
          {/* Paper Chrome Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule bg-vellum px-5 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <FileText className="h-4 w-4 text-muted shrink-0" />
              <div className="truncate">
                <p className="text-sm font-semibold text-ink truncate">
                  {uploadedFileName || `${vendorName} — ${activeDocLabel}`}
                </p>
                <p className="text-[11px] text-muted">
                  {result
                    ? `${result.page_count} page${result.page_count > 1 ? 's' : ''} · ${result.verified_clauses.length} highlight${result.verified_clauses.length === 1 ? '' : 's'} verified verbatim`
                    : 'Preparing document review...'}
                </p>
              </div>
            </div>
            {loading && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Reviewing...
              </span>
            )}
          </div>

          {/* Paper Body: Edit Mode vs Live Annotated Reading Mode */}
          {isEditing ? (
            <div className="p-5 sm:p-7 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="text-xs font-medium text-ink">Vendor or Client Name</span>
                  <input
                    type="text"
                    value={vendorName}
                    onChange={(e) => setVendorName(e.target.value)}
                    className="w-full rounded-md border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-emerald focus:bg-vellum focus:outline-none"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-ink">Subprocessors (optional)</span>
                  <input
                    type="text"
                    value={subprocessorsInput}
                    onChange={(e) => setSubprocessorsInput(e.target.value)}
                    placeholder="e.g. Microsoft Azure, AWS"
                    className="w-full rounded-md border border-rule-strong bg-paper px-3 py-2 text-sm text-ink focus:border-emerald focus:bg-vellum focus:outline-none"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-ink">Contract Text</span>
                <textarea
                  value={contractText}
                  onChange={(e) => {
                    setContractText(e.target.value);
                    setPdfBase64(null);
                    setUploadedFileName(null);
                    setSelectedPresetId('custom');
                  }}
                  rows={14}
                  placeholder="Paste any SaaS/AI MSA, DPA, API ToS, or freelance client agreement..."
                  className="w-full rounded-md border border-rule-strong bg-paper px-4 py-3 font-serif text-[15px] leading-relaxed text-ink focus:border-emerald focus:bg-vellum focus:outline-none"
                />
              </label>
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-muted">
                  Exact sentences are verified character-for-character against this text.
                </p>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void runAudit()}
                  className="inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2 text-sm font-semibold text-vellum hover:bg-ink/90 disabled:opacity-60 transition-colors"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                  Review Contract
                </button>
              </div>
            </div>
          ) : result?.status === 'BLOCKED_PROMPT_INJECTION' ? (
            <div className="p-6 sm:p-10 space-y-5">
              <div className="flex items-start gap-3 rounded-lg border border-redline/30 bg-redline-bg/70 p-4">
                <ShieldAlert className="h-5 w-5 text-redline shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="font-serif text-xl font-semibold text-redline">
                    Hidden Attack Stopped Before Any AI Read This File
                  </h3>
                  <p className="text-sm leading-relaxed text-ink/85">
                    Our pre-review firewall caught hidden instructions embedded inside this document (such as white-on-white PDF text, invisible fonts, or command overrides) designed to trick an automated reviewer into marking risky clauses as safe.
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {result.injection_scan.findings.map((f) => (
                  <div key={f.id} className="rounded-lg border border-rule bg-paper/70 p-3.5 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-redline">
                        {f.vector.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[11px] text-muted">Found in {f.location.replace(/_/g, ' ')}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-ink">{f.explanation}</p>
                    <p className="font-mono text-[11px] text-muted break-all">{f.excerpt}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : result?.status === 'UNREADABLE_PDF' ? (
            <div className="p-6 sm:p-10 space-y-4">
              <div className="flex items-start gap-3 rounded-lg border border-amber/40 bg-amber-bg/70 p-4">
                <AlertTriangle className="h-5 w-5 text-amber shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="font-serif text-xl font-semibold text-ink">
                    Could Not Read PDF Text Safely
                  </h3>
                  <p className="text-sm leading-relaxed text-ink/85">
                    {result.extraction_warning ||
                      'This PDF appears to use scanned images or unsupported font encodings. We refused to mark it as low risk so hidden contract traps are never missed.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-2 rounded-md bg-ink px-4 py-2 text-xs font-semibold text-vellum hover:bg-ink/90"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Paste Contract Text Instead
              </button>
            </div>
          ) : (
            <div className="px-6 py-7 sm:px-10 sm:py-9 min-h-[420px]">
              {result ? (
                <div className="font-serif text-[17px] leading-[1.78] text-ink whitespace-pre-wrap max-w-[65ch]">
                  {annotatedSegments.map((seg, idx) => {
                    if (seg.kind === 'plain' || !seg.clause) {
                      return <span key={idx}>{seg.text}</span>;
                    }
                    const clause = seg.clause;
                    const isActive = activeClauseId === clause.clause_id;
                    const isCritical = clause.severity === 'CRITICAL';
                    return (
                      <mark
                        key={clause.clause_id}
                        id={`paper-clause-${clause.clause_id}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => focusClause(clause.clause_id, 'card')}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            focusClause(clause.clause_id, 'card');
                          }
                        }}
                        className={`cursor-pointer rounded px-1 py-0.5 text-ink transition-colors ${
                          isCritical
                            ? isActive
                              ? 'bg-redline-bg ring-2 ring-redline/60'
                              : 'bg-redline-bg/80 hover:bg-redline-bg'
                            : isActive
                              ? 'bg-amber-bg ring-2 ring-amber/60'
                              : 'bg-amber-bg/80 hover:bg-amber-bg'
                        }`}
                        title={`${getClauseTitle(clause.trap_category)} — click to view suggested revision`}
                      >
                        {seg.text}
                      </mark>
                    );
                  })}
                </div>
              ) : (
                <div className="font-serif text-[17px] leading-[1.78] text-ink/90 whitespace-pre-wrap max-w-[65ch]">
                  {contractText}
                </div>
              )}
            </div>
          )}
        </section>

        {/* RIGHT COLUMN (5/12): Redline & Negotiation Desk */}
        <aside className="lg:col-span-5 space-y-4">
          {/* Primary Verdict & Word Export Card */}
          <div className="rounded-xl border border-rule bg-vellum p-5 space-y-4">
            {result ? (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h2 className="font-serif text-xl font-semibold text-ink">
                      {result.status === 'BLOCKED_PROMPT_INJECTION'
                        ? 'Document Quarantined'
                        : result.status === 'UNREADABLE_PDF'
                          ? 'Unreadable PDF — Not Scored Safe'
                          : result.verified_clauses.length === 0
                            ? 'No major traps detected'
                            : `${result.verified_clauses.length} risky clause${result.verified_clauses.length === 1 ? '' : 's'} to revise`}
                    </h2>
                    <p className="text-xs leading-relaxed text-muted">
                      {result.status === 'BLOCKED_PROMPT_INJECTION'
                        ? `${result.injection_scan.finding_count} hidden manipulation attempt(s) blocked before review.`
                        : result.status === 'UNREADABLE_PDF'
                          ? 'PDF text could not be extracted reliably. Paste selectable text to review.'
                          : `Risk score ${result.risk_score}/100 · Every quote matched word-for-word in the document.`}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      result.risk_band === 'CRITICAL' || result.risk_band === 'BLOCKED_INJECTION'
                        ? 'border-redline/30 bg-redline-bg text-redline'
                        : result.risk_band === 'HIGH' || result.risk_band === 'MODERATE' || result.risk_band === 'UNREADABLE_PDF'
                          ? 'border-amber/30 bg-amber-bg text-amber'
                          : 'border-emerald/30 bg-emerald-bg text-emerald'
                    }`}
                  >
                    {result.risk_band === 'BLOCKED_INJECTION'
                      ? 'Blocked'
                      : result.risk_band === 'UNREADABLE_PDF'
                        ? 'Unreadable'
                        : `${result.risk_band.charAt(0)}${result.risk_band.slice(1).toLowerCase()}`}
                  </span>
                </div>

                {result.docx_base64 && (
                  <button
                    type="button"
                    onClick={downloadDocx}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald px-4 py-2.5 text-sm font-semibold text-vellum hover:bg-emerald/90 transition-colors"
                  >
                    <Download className="h-4 w-4" />
                    Download Word (.docx) Track Changes
                  </button>
                )}

                {result.status === 'COMPLETED' && result.verified_clauses.length > 0 && (
                  <p className="text-[11px] text-muted flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald shrink-0" />
                    Prices, dates & legal party names stayed locked unless directly flagged.
                  </p>
                )}
              </>
            ) : (
              <div className="space-y-3">
                <div className="space-y-1">
                  <h2 className="font-serif text-xl font-semibold text-ink">Ready to review</h2>
                  <p className="text-xs leading-relaxed text-muted">
                    Click below to highlight risky clauses, verify verbatim quotes, check live vendor background on Bittensor, and generate a Word Track-Changes <code className="font-mono">.docx</code>.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void runAudit()}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-ink px-4 py-2.5 text-sm font-semibold text-vellum hover:bg-ink/90 disabled:opacity-60 transition-colors"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                  {loading ? 'Reviewing contract...' : 'Review This Contract Live'}
                </button>
              </div>
            )}
          </div>

          {/* Interactive Clause Redline Cards */}
          {result && result.verified_clauses.map((clause) => {
            const redline = result.redlines.find((r) => r.clause_id === clause.clause_id);
            if (!redline) return null;
            const isActive = activeClauseId === clause.clause_id;
            const activeTone = emailToneByClause[clause.clause_id] ?? 'collaborative';
            const activeEmail = redline.emails[activeTone];

            return (
              <article
                key={clause.clause_id}
                id={`card-clause-${clause.clause_id}`}
                onClick={() => focusClause(clause.clause_id, 'paper')}
                className={`rounded-xl border bg-vellum p-4 space-y-3 cursor-pointer transition-all ${
                  isActive
                    ? 'border-ink ring-1 ring-ink/15 shadow-sm'
                    : 'border-rule hover:border-rule-strong'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <h3 className="text-sm font-semibold text-ink leading-snug">
                      {getClauseTitle(clause.trap_category)}
                    </h3>
                    <p className="text-[11px] text-muted">
                      Page {clause.page} · {clause.legal_basis}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                      clause.severity === 'CRITICAL'
                        ? 'border-redline/30 bg-redline-bg text-redline'
                        : 'border-amber/30 bg-amber-bg text-amber'
                    }`}
                  >
                    {SEVERITY_HUMAN_LABELS[clause.severity]}
                  </span>
                </div>

                <p className="text-xs leading-relaxed text-muted">{clause.plain_english_risk}</p>

                {!redline.diff_guard.approved && (
                  <div className="rounded-md border border-amber/40 bg-amber-bg/70 p-2.5 text-xs space-y-0.5">
                    <p className="font-semibold text-amber flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      Held by Commercial-Lock Guard — Manual Review Required
                    </p>
                    <p className="text-ink/85">{redline.diff_guard.reason} Automated Track-Changes insertion was withheld from the .docx file.</p>
                  </div>
                )}

                {/* Compact Word-style Inline Diff */}
                <div className="rounded-lg border border-rule bg-paper/70 p-3 space-y-2 text-xs leading-relaxed">
                  <div>
                    <span className="font-medium text-redline mr-1.5">Remove:</span>
                    <span className="text-ink/80 line-through decoration-redline/60">
                      {clause.exact_source_slice}
                    </span>
                  </div>
                  <div className="border-t border-rule pt-2">
                    <span className="font-medium text-emerald mr-1.5">Replace with:</span>
                    <span className="text-ink">{redline.proposed_replacement}</span>
                  </div>
                </div>

                {/* 3-Tone Reply Email Drawer inside Card */}
                <div
                  className="pt-1 space-y-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1 rounded-md bg-paper p-0.5">
                      {(['collaborative', 'firm', 'walk_away'] as EmailTone[]).map((tone) => (
                        <button
                          key={tone}
                          type="button"
                          onClick={() =>
                            setEmailToneByClause((prev) => ({ ...prev, [clause.clause_id]: tone }))
                          }
                          className={`rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                            activeTone === tone
                              ? 'bg-vellum text-ink shadow-xs'
                              : 'text-muted hover:text-ink'
                          }`}
                        >
                          {TONE_LABELS[tone]}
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
                      className="inline-flex items-center gap-1 rounded-md border border-rule-strong bg-vellum px-2.5 py-1 text-[11px] font-medium text-ink hover:bg-paper transition-colors"
                    >
                      {copiedId === `${clause.clause_id}-${activeTone}` ? (
                        <>
                          <Check className="h-3 w-3 text-emerald" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy Reply Email
                        </>
                      )}
                    </button>
                  </div>
                  {isActive && (
                    <div className="rounded-md border border-rule bg-paper/50 p-2.5 space-y-1">
                      <p className="text-[11px] font-semibold text-ink">{activeEmail.subject}</p>
                      <p className="text-[11px] leading-relaxed text-muted whitespace-pre-wrap">
                        {activeEmail.body}
                      </p>
                    </div>
                  )}
                </div>
              </article>
            );
          })}

          {/* Human-Readable Vendor Background Check */}
          {result && (result.vendor_intel.numinous || result.vendor_intel.alpharidge) && (
            <div className="rounded-xl border border-rule bg-vellum p-4 space-y-3">
              <div className="flex items-center gap-2 text-ink">
                <Building2 className="h-4 w-4 text-emerald" />
                <h3 className="text-sm font-semibold">Outside-the-PDF Background Check</h3>
              </div>

              {result.vendor_intel.numinous && (
                <div className="space-y-1 text-xs">
                  {result.vendor_intel.numinous.matches.length > 0 ? (
                    <ul className="space-y-1 text-muted">
                      {result.vendor_intel.numinous.matches.slice(0, 3).map((m) => (
                        <li key={m.entity_id}>
                          <strong className="text-ink">{m.name}</strong>
                          {m.matched_alias ? ` (linked via ${m.matched_alias})` : ''} —{' '}
                          {m.relationships.toLocaleString('en-US')} mapped corporate connections
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-muted">
                      No public parent-company matches found for {result.vendor_name} among major indexed vendors.
                    </p>
                  )}
                </div>
              )}

              {result.vendor_intel.alpharidge && (
                <div className="border-t border-rule pt-2 text-xs text-muted">
                  {result.vendor_intel.alpharidge.matching_items.length > 0 ? (
                    <ul className="space-y-1">
                      {result.vendor_intel.alpharidge.matching_items.slice(0, 2).map((item) => (
                        <li key={item.id} className="text-ink">
                          {item.headline}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>
                      No breaking alerts matching {result.vendor_name} in the latest{' '}
                      {result.vendor_intel.alpharidge.total_live_items_scanned} verified news items.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Bottom Collapsible Privacy & Bittensor Technical Proof Drawer (Collapsed by default!) */}
      {result && (
        <section className="rounded-xl border border-rule bg-vellum overflow-hidden">
          <button
            type="button"
            onClick={() => setProofOpen((v) => !v)}
            className="w-full px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-paper/40 transition-colors"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
              <ShieldCheck className="h-4 w-4 text-emerald shrink-0" />
              <span className="font-medium text-ink">Privacy & Bittensor Proof</span>
              <span>
                · {result.subnet_hops.filter((h) => h.execution_mode === 'LIVE_KEYLESS' || h.execution_mode === 'LIVE_API_KEY').length} live subnet(s)
              </span>
              {result.chain_anchor && (
                <span className="font-mono text-[11px] text-emerald tabular-nums">
                  · Finney #{result.chain_anchor.block_number.toLocaleString('en-US')}
                </span>
              )}
              <span>· {result.receipt.quote_gate.verified_count}/{result.receipt.quote_gate.extracted_count} quotes verified</span>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-ink">
              {proofOpen ? 'Hide Technical Details' : 'Inspect Technical Proof'}
              {proofOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
            </span>
          </button>

          {proofOpen && (
            <div className="border-t border-rule p-5 space-y-5 bg-paper/30">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-muted max-w-2xl">
                  Honest telemetry: unconfigured keyed subnets display <code className="font-mono">NOT CONFIGURED</code> and never return fake Bittensor output. Extraction engine: <code className="font-mono text-ink">{result.receipt.extraction_engine}</code> · Redline engine: <code className="font-mono text-ink">{result.receipt.redline_engine}</code>.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={downloadReceiptJson}
                    className="inline-flex items-center gap-1.5 rounded-md border border-rule-strong bg-vellum px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export Receipt JSON
                  </button>
                  <Link
                    href="/verify"
                    className="inline-flex items-center gap-1.5 rounded-md border border-rule-strong bg-vellum px-3 py-1.5 text-xs font-medium text-ink hover:bg-paper"
                  >
                    Verify Offline
                  </Link>
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-3 text-xs">
                <div className="rounded-lg border border-rule bg-vellum p-3 space-y-1">
                  <p className="font-semibold text-ink">Exact-Quote Verifier</p>
                  <p className="font-mono text-[11px] text-emerald tabular-nums">
                    {result.receipt.quote_gate.verified_count} verified · {result.receipt.quote_gate.rejected_count} rejected
                  </p>
                </div>
                <div className="rounded-lg border border-rule bg-vellum p-3 space-y-1">
                  <p className="font-semibold text-ink">Commercial-Lock Guard</p>
                  <p className="font-mono text-[11px] text-emerald tabular-nums">
                    {result.receipt.diff_gate.approved_count} passed · {result.receipt.diff_gate.blocked_count} held
                  </p>
                </div>
                <div className="rounded-lg border border-rule bg-vellum p-3 space-y-1">
                  <p className="font-semibold text-ink">Pre-TEE Injection Firewall</p>
                  <p className={`font-mono text-[11px] tabular-nums ${result.injection_scan.blocked ? 'text-redline' : 'text-emerald'}`}>
                    {result.injection_scan.blocked ? `BLOCKED (${result.injection_scan.finding_count})` : 'PASS (0 threats)'}
                  </p>
                </div>
              </div>

              <div className="rounded-lg border border-rule bg-vellum overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-rule bg-paper/70 text-muted">
                    <tr>
                      <th className="px-4 py-2 font-medium">Subnet</th>
                      <th className="px-4 py-2 font-medium">Mode</th>
                      <th className="px-4 py-2 font-medium">Data Shared</th>
                      <th className="px-4 py-2 font-medium text-right">Latency</th>
                      <th className="px-4 py-2 font-medium text-right">Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {result.subnet_hops.map((hop) => (
                      <tr key={hop.subnet_id}>
                        <td className="px-4 py-2 font-medium text-ink whitespace-nowrap">
                          <span className="font-mono mr-1.5">{hop.subnet_id}</span>
                          <span className="text-muted font-normal">{hop.subnet_name}</span>
                        </td>
                        <td className="px-4 py-2 whitespace-nowrap">
                          <ExecutionModeBadge mode={hop.execution_mode} />
                        </td>
                        <td className="px-4 py-2 font-mono text-[10px] text-muted whitespace-nowrap">
                          {hop.privacy_scope}
                        </td>
                        <td className="px-4 py-2 font-mono text-[11px] text-right tabular-nums whitespace-nowrap">
                          {hop.latency_ms}ms
                        </td>
                        <td className="px-4 py-2 font-mono text-[11px] text-right tabular-nums whitespace-nowrap">
                          ${hop.cost_usd.toFixed(6)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted font-mono">
                <span>Receipt SHA-256: {result.receipt.canonical_sha256.slice(0, 24)}...</span>
                <Link href="/attack-lab" className="text-emerald hover:underline font-sans">
                  Open 10/10 Attack Lab →
                </Link>
                <Link href="/judge" className="text-emerald hover:underline font-sans">
                  Open Judge Guide →
                </Link>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
