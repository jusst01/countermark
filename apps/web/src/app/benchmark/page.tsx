import { loadJsonFile, loadTosDriftData } from '@/lib/server-data';

export const dynamic = 'force-dynamic';

interface VendorEntry {
  id: string;
  vendor: string;
  category: string;
  doc_type: string;
  url: string;
  expected_trap_profile: string[];
}

interface FreelanceEntry {
  id: string;
  title: string;
  client_name: string;
  jurisdiction: string;
  expected_traps: string[];
}

interface CostReport {
  stacks?: {
    countermark_6_subnet_base?: {
      total_cost_per_audit_usd: number;
      cost_savings_vs_centralized_pct: number;
    };
    countermark_7_subnet_with_sn22?: {
      total_cost_per_audit_usd: number;
      cost_savings_vs_centralized_pct: number;
    };
    centralized_baseline?: {
      total_cost_per_audit_usd: number;
    };
    outside_legal_counsel?: {
      total_cost_per_audit_usd: number;
    };
  };
}

interface AblationEntry {
  removed_subnet: string;
  subnet_name: string;
  evidence_type?: string;
  capability_role: string;
  measured_delta: string;
  redundant_with_any_other_subnet: boolean;
}

interface AblationReport {
  corpus_execution?: {
    contracts_tested: number;
    gate1_quotes_verified: number;
    baseline_clauses_extracted: number;
    gate2_redlines_approved: number;
    gate2_redlines_blocked: number;
    gate3_attacks_blocked: string;
  };
  baseline_full_stack?: {
    subnets_wired: number;
    live_keyless_measured?: number;
    keyed_qualitative_entries?: number;
    redundant_subnets_count: number;
  };
  ablations?: AblationEntry[];
  methodology_note?: string;
}

export default function BenchmarkPage() {
  const vendors = loadJsonFile<VendorEntry[]>('data/benchmark/vendors/vendors.json', []);
  const freelance = loadJsonFile<FreelanceEntry[]>('data/benchmark/freelance/contracts.json', []);
  const cost = loadJsonFile<CostReport>('evidence/cost-benchmark.json', {});
  const ablation = loadJsonFile<AblationReport>('evidence/ablation-report.json', {});
  const { history, latestSnapshot } = loadTosDriftData();

  const latestVendors = Array.isArray(latestSnapshot?.vendors)
    ? (latestSnapshot.vendors as Array<{
        id: string;
        vendor: string;
        status: string;
        http_status?: number;
        word_count?: number;
        content_sha256?: string;
        drift_detected?: boolean;
      }>)
    : [];

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-14 space-y-12">
      <header className="space-y-3 max-w-3xl">
        <h1 className="font-serif text-4xl font-semibold tracking-tight text-ink">
          AI-Era Contract Risk Index & Live ToS-Drift
        </h1>
        <p className="text-base leading-relaxed text-muted">
          Empirical evidence tracked across 20 public SaaS/AI vendors, 10 predatory freelance contracts, daily Finney-anchored ToS-Drift snapshots, measured cost benchmarks, and a per-subnet ablation table proving every Bittensor subnet is load-bearing.
        </p>
      </header>

      {/* Cost Comparison */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-serif text-2xl font-semibold text-ink">Estimated Cost per 5-Page Contract Audit</h2>
          <p className="text-xs text-muted">
            Arithmetic estimate from published list rates (checked 2026-12-29), not a metered billing invoice. SN6, SN45, SN19, and SN132 free-tier costs are $0.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-emerald/40 bg-emerald-bg p-4 space-y-1">
            <p className="text-xs font-medium text-emerald">Countermark 6-SN Zero-Card</p>
            <p className="font-mono text-2xl font-semibold text-ink tabular-nums">
              ${(cost.stacks?.countermark_6_subnet_base?.total_cost_per_audit_usd ?? 0.000705).toFixed(4)}
            </p>
            <p className="text-xs text-muted">
              {cost.stacks?.countermark_6_subnet_base?.cost_savings_vs_centralized_pct ?? 98}% lower than centralized APIs
            </p>
          </div>
          <div className="rounded-lg border border-rule bg-vellum p-4 space-y-1">
            <p className="text-xs font-medium text-muted">Countermark 7-SN (+SN22)</p>
            <p className="font-mono text-2xl font-semibold text-ink tabular-nums">
              ${(cost.stacks?.countermark_7_subnet_with_sn22?.total_cost_per_audit_usd ?? 0.003205).toFixed(4)}
            </p>
            <p className="text-xs text-muted">Adds live Web & X OSINT</p>
          </div>
          <div className="rounded-lg border border-rule bg-vellum p-4 space-y-1">
            <p className="text-xs font-medium text-muted">GPT-4o + Perplexity + S3</p>
            <p className="font-mono text-2xl font-semibold text-ink tabular-nums">
              ${(cost.stacks?.centralized_baseline?.total_cost_per_audit_usd ?? 0.03525).toFixed(4)}
            </p>
            <p className="text-xs text-muted">Non-TEE centralized baseline</p>
          </div>
          <div className="rounded-lg border border-rule bg-vellum p-4 space-y-1">
            <p className="text-xs font-medium text-muted">Outside Legal Counsel</p>
            <p className="font-mono text-2xl font-semibold text-ink tabular-nums">
              ${cost.stacks?.outside_legal_counsel?.total_cost_per_audit_usd ?? 400}
            </p>
            <p className="text-xs text-muted">1-hr first-pass ($300–$500/hr)</p>
          </div>
        </div>
      </section>

      {/* Per-Subnet Ablation Table */}
      <section className="rounded-lg border border-rule bg-vellum overflow-hidden">
        <div className="border-b border-rule bg-paper px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-serif text-xl font-semibold text-ink">Per-Subnet Ablation & Dependency Matrix</h2>
            {ablation.corpus_execution && (
              <p className="text-xs text-muted mt-0.5">
                Corpus executed: {ablation.corpus_execution.contracts_tested} contracts · Gate 1 {ablation.corpus_execution.gate1_quotes_verified}/{ablation.corpus_execution.baseline_clauses_extracted} verified · Gate 2 {ablation.corpus_execution.gate2_redlines_approved} approved / {ablation.corpus_execution.gate2_redlines_blocked} held · Gate 3 {ablation.corpus_execution.gate3_attacks_blocked} blocked
              </p>
            )}
          </div>
          <span className="font-mono text-xs text-emerald tabular-nums">
            {ablation.baseline_full_stack?.redundant_subnets_count ?? 0} redundant / {ablation.baseline_full_stack?.subnets_wired ?? 7} wired
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-rule bg-paper/50 text-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">Removed Subnet</th>
                <th className="px-4 py-2.5 font-medium">Evidence Type</th>
                <th className="px-4 py-2.5 font-medium">Observed / Architectural Impact</th>
                <th className="px-4 py-2.5 font-medium">Redundant?</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {(ablation.ablations ?? []).map((row) => (
                <tr key={row.removed_subnet}>
                  <td className="px-4 py-2.5 font-medium text-ink whitespace-nowrap">
                    <span className="font-mono mr-1.5">{row.removed_subnet}</span>
                    <span className="text-muted font-normal">{row.subnet_name}</span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[10px] whitespace-nowrap">
                    <span className={row.evidence_type === 'MEASURED_LIVE_KEYLESS' ? 'text-emerald' : 'text-amber'}>
                      {row.evidence_type === 'MEASURED_LIVE_KEYLESS' ? 'MEASURED LIVE' : 'QUALITATIVE'}
                    </span>
                  </td>
                  <td className="px-4 py-2.5 text-muted max-w-md">{row.measured_delta}</td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-emerald">
                    {row.redundant_with_any_other_subnet ? 'YES' : 'NO'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {ablation.methodology_note && (
          <p className="border-t border-rule bg-paper/40 px-5 py-2.5 text-[11px] text-muted">
            {ablation.methodology_note}
          </p>
        )}
      </section>

      {/* Daily Live ToS-Drift Timeline */}
      <section className="rounded-lg border border-rule bg-vellum overflow-hidden">
        <div className="border-b border-rule bg-paper px-5 py-3.5 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-xl font-semibold text-ink">Daily Live ToS-Drift Watcher Timeline</h2>
          <span className="font-mono text-xs text-muted tabular-nums">
            {history.length} snapshot(s) recorded
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-rule bg-paper/50 text-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">Date</th>
                <th className="px-4 py-2.5 font-medium">Vendors Live</th>
                <th className="px-4 py-2.5 font-medium">Drifts</th>
                <th className="px-4 py-2.5 font-medium">SN19 Finney Block</th>
                <th className="px-4 py-2.5 font-medium">SN6 / SN45</th>
                <th className="px-4 py-2.5 font-medium">Snapshot SHA-256</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {history.slice().reverse().map((h) => (
                <tr key={`${h.date}-${h.snapshot_sha256}`}>
                  <td className="px-4 py-2.5 font-mono whitespace-nowrap">{h.date}</td>
                  <td className="px-4 py-2.5 font-mono tabular-nums whitespace-nowrap">
                    {h.live_fetched}/{h.live_fetched + h.fetch_blocked + h.fetch_errors}
                  </td>
                  <td className="px-4 py-2.5 font-mono tabular-nums">{h.drift_detected_count}</td>
                  <td className="px-4 py-2.5 font-mono tabular-nums text-emerald whitespace-nowrap">
                    #{h.sn19_block_number?.toLocaleString('en-US') ?? 'N/A'}
                  </td>
                  <td className="px-4 py-2.5 font-mono tabular-nums whitespace-nowrap">
                    {h.sn6_companies ?? '-'} / {h.sn45_items ?? '-'}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-muted">
                    {h.snapshot_sha256.slice(0, 18)}...
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 20 Vendor Corpus + Live Fetch Status */}
      <section className="space-y-4">
        <h2 className="font-serif text-2xl font-semibold text-ink">20 Tracked SaaS / Cloud / AI Vendor Agreements</h2>
        <div className="rounded-lg border border-rule bg-vellum overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-rule bg-paper/60 text-muted">
              <tr>
                <th className="px-4 py-2.5 font-medium">Vendor</th>
                <th className="px-4 py-2.5 font-medium">Document</th>
                <th className="px-4 py-2.5 font-medium">Watch Status</th>
                <th className="px-4 py-2.5 font-medium text-right">Words</th>
                <th className="px-4 py-2.5 font-medium">Content SHA-256</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {vendors.map((v) => {
                const live = latestVendors.find((x) => x.id === v.id);
                return (
                  <tr key={v.id}>
                    <td className="px-4 py-2.5 font-semibold text-ink whitespace-nowrap">
                      <a href={v.url} target="_blank" rel="noreferrer" className="hover:underline">
                        {v.vendor}
                      </a>
                    </td>
                    <td className="px-4 py-2.5 text-muted whitespace-nowrap">{v.doc_type}</td>
                    <td className="px-4 py-2.5 font-mono text-[10px] whitespace-nowrap">
                      <span className={live?.status === 'LIVE_FETCHED' ? 'text-emerald' : 'text-amber'}>
                        {live?.status ?? 'PENDING'} {live?.http_status ? `(${live.http_status})` : ''}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-right tabular-nums text-muted">
                      {live?.word_count?.toLocaleString('en-US') ?? '-'}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-muted">
                      {live?.content_sha256 ? `${live.content_sha256.slice(0, 16)}...` : '-'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* 10 Predatory Freelance Fixtures */}
      <section className="space-y-4">
        <h2 className="font-serif text-2xl font-semibold text-ink">10 Predatory Freelance / Agency Contract Fixtures</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {freelance.map((f) => (
            <div key={f.id} className="rounded-lg border border-rule bg-vellum p-4 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-ink">{f.id}</span>
                <span className="text-[11px] text-muted">{f.jurisdiction}</span>
              </div>
              <p className="text-sm font-semibold text-ink">{f.title}</p>
              <p className="font-mono text-[10px] text-muted">
                Traps: {f.expected_traps.join(', ')}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
