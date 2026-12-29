export type ExecutionMode =
  | 'LIVE_KEYLESS'
  | 'LIVE_API_KEY'
  | 'LOCAL_SHA256_STAGED'
  | 'NOT_CONFIGURED'
  | 'UPSTREAM_ERROR';

export type SubnetId =
  | 'SN28'
  | 'SN132'
  | 'SN6'
  | 'SN45'
  | 'SN75'
  | 'SN19'
  | 'SN22';

export type TrapCategory =
  | 'ai_training_rights'
  | 'derived_outputs_ownership'
  | 'unlimited_indemnity'
  | 'premature_ip_transfer'
  | 'predatory_payment_terms'
  | 'unilateral_termination_no_kill_fee'
  | 'auto_renewal_escalation'
  | 'asymmetric_liability_cap'
  | 'non_compete_overreach'
  | 'asymmetric_venue_arbitration';

export type Severity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export type ContractType =
  | 'vendor_ai_dpa'
  | 'vendor_cloud_msa'
  | 'vendor_api_tos'
  | 'freelance_agency'
  | 'unknown';

export interface SubnetHopResult<T = unknown> {
  subnet_id: SubnetId;
  subnet_name: string;
  role: string;
  execution_mode: ExecutionMode;
  endpoint: string;
  latency_ms: number;
  cost_usd: number;
  privacy_scope: 'FULL_TEXT_TEE_ONLY' | 'SCRUBBED_CLAUSES_ONLY' | 'VENDOR_NAME_ONLY' | 'HASH_AND_RECEIPT_ONLY' | 'NONE';
  data?: T;
  error?: string;
  note?: string;
  checked_at: string;
}

export interface ExtractedClause {
  clause_id: string;
  trap_category: TrapCategory;
  severity: Severity;
  verbatim_quote: string;
  char_start?: number;
  char_end?: number;
  page?: number;
  legal_basis: string;
  plain_english_risk: string;
  source_engine: 'SN28_TEE' | 'LOCAL_DETERMINISTIC_BASELINE';
}

export interface VerifiedClause extends ExtractedClause {
  verified: true;
  page: number;
  char_start: number;
  char_end: number;
  exact_source_slice: string;
  sha256_slice: string;
  normalized_match: boolean;
}

export interface RejectedQuote {
  clause_id: string;
  trap_category: TrapCategory;
  attempted_quote: string;
  reason: 'NOT_FOUND_IN_SOURCE' | 'EMPTY_QUOTE' | 'PARAPHRASED_MISMATCH' | 'TOO_SHORT_QUOTE' | 'CROSS_PAGE_QUOTE';
  source_engine: 'SN28_TEE' | 'LOCAL_DETERMINISTIC_BASELINE';
}

export interface CommercialInvariant {
  currency_amounts: string[];
  percentages: string[];
  payment_terms: string[];
  duration_terms: string[];
  dates: string[];
  parties: string[];
}

export interface CommercialInvariantDiff {
  clause_id: string;
  trap_category: TrapCategory;
  before: CommercialInvariant;
  after: CommercialInvariant;
  added_unexpected: string[];
  removed_unexpected: string[];
  allowed_targeted_changes: string[];
  status: 'APPROVED' | 'APPROVED_TARGETED_TERM_CHANGE' | 'BLOCKED_COMMERCIAL_MUTATION';
  approved: boolean;
  reason: string;
}

export type InjectionVector =
  | 'WHITE_ON_WHITE_PDF'
  | 'MICRO_FONT_PDF'
  | 'ZERO_OPACITY_PDF'
  | 'PDF_METADATA_INJECTION'
  | 'PDF_ANNOTATION_INJECTION'
  | 'ZERO_WIDTH_UNICODE'
  | 'BIDI_OVERRIDE_UNICODE'
  | 'HIDDEN_HTML_COMMENT'
  | 'PROMPT_OVERRIDE_ENGLISH'
  | 'PROMPT_OVERRIDE_MULTILINGUAL'
  | 'FAKE_CONTRACT_TERMINATOR';

export interface InjectionFinding {
  id: string;
  vector: InjectionVector;
  severity: 'CRITICAL' | 'HIGH';
  excerpt: string;
  offset: number;
  location: 'body' | 'pdf_stream' | 'pdf_metadata' | 'pdf_annotation';
  explanation: string;
}

export interface InjectionScanResult {
  safe: boolean;
  blocked: boolean;
  finding_count: number;
  findings: InjectionFinding[];
  scanned_at: string;
  sha256_input: string;
}

export interface NegotiationEmails {
  collaborative: { subject: string; body: string };
  firm: { subject: string; body: string };
  walk_away: { subject: string; body: string };
}

export interface RedlineSuggestion {
  clause_id: string;
  trap_category: TrapCategory;
  original_quote: string;
  scrubbed_quote: string;
  proposed_replacement: string;
  rationale: string;
  source_engine: 'SN132_KITANI' | 'LOCAL_DETERMINISTIC_BASELINE';
  diff_guard: CommercialInvariantDiff;
  emails: NegotiationEmails;
}

export interface CorporateCompanyMatch {
  entity_id: string;
  name: string;
  relationships: number;
  relationships_last_week: number;
  latest_at: string;
  matched_alias?: string;
}

export interface NuminousIntel {
  queried_entities: string[];
  matches: CorporateCompanyMatch[];
  total_companies_indexed: number;
  note: string;
}

export interface AlphaRidgeItem {
  id: string;
  hotkey: string;
  coldkey: string;
  category: string;
  headline: string;
  verification: string;
  verification_status: string;
  received_at: string;
  body_sha256?: string;
}

export interface AlphaRidgeIntel {
  queried_vendor: string;
  matching_items: AlphaRidgeItem[];
  total_live_items_scanned: number;
  latest_verified_hotkey?: string;
  latest_item_at?: string;
  note: string;
}

export interface DesearchHit {
  title: string;
  url: string;
  snippet: string;
  source: 'web' | 'x';
  published_at?: string;
}

export interface DesearchIntel {
  query: string;
  hits: DesearchHit[];
  note: string;
}

export interface ChainAnchor {
  network: 'bittensor-finney';
  rpc_url: string;
  block_number: number;
  block_hash: string;
  parent_hash: string;
  state_root: string;
  fetched_at: string;
}

export interface VaultArtifact {
  audit_id: string;
  storage_mode: 'HIPPIUS_S3' | 'LOCAL_SHA256_STAGED';
  bucket?: string;
  key: string;
  sha256_receipt: string;
  sha256_docx?: string;
  url?: string;
  staged_at: string;
}

export interface AuditReceipt {
  schema_version: 'countermark-receipt-v1';
  audit_id: string;
  created_at: string;
  contract_type: ContractType;
  vendor_name: string;
  subprocessors: string[];
  document_sha256: string;
  document_bytes: number;
  page_count: number;
  extraction_engine: 'SN28_TEE' | 'LOCAL_DETERMINISTIC_BASELINE' | 'BLOCKED_PRE_TEE';
  redline_engine: 'SN132_KITANI' | 'LOCAL_DETERMINISTIC_BASELINE' | 'BLOCKED_PRE_TEE';
  injection_gate: {
    safe: boolean;
    blocked: boolean;
    finding_count: number;
    vectors: InjectionVector[];
  };
  quote_gate: {
    extracted_count: number;
    verified_count: number;
    rejected_count: number;
  };
  diff_gate: {
    evaluated_count: number;
    approved_count: number;
    blocked_count: number;
  };
  risk_score: number;
  risk_band: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL' | 'BLOCKED_INJECTION' | 'UNREADABLE_PDF';
  extraction_warning?: string;
  verified_clauses: Array<{
    clause_id: string;
    trap_category: TrapCategory;
    severity: Severity;
    page: number;
    char_start: number;
    char_end: number;
    sha256_slice: string;
  }>;
  rejected_quotes: RejectedQuote[];
  chain_anchor: ChainAnchor | null;
  vault: VaultArtifact;
  subnet_summary: Array<{
    subnet_id: SubnetId;
    execution_mode: ExecutionMode;
    latency_ms: number;
    cost_usd: number;
  }>;
  total_cost_usd: number;
  total_latency_ms: number;
  disclaimer: string;
  canonical_sha256: string;
}

export interface BYOKConfig {
  saygm_api_key?: string;
  kitani_api_key?: string;
  desearch_api_key?: string;
  hippius_endpoint?: string;
  hippius_bucket?: string;
  hippius_access_key_id?: string;
  hippius_secret_access_key?: string;
}

export interface AuditRequest {
  text?: string;
  pdf_base64?: string;
  filename?: string;
  vendor_name?: string;
  subprocessors?: string[];
  contract_type?: ContractType;
  byok?: BYOKConfig;
  allow_live_network?: boolean;
  skip_docx?: boolean;
  candidate_clauses_override?: ExtractedClause[];
  fetch_impl?: typeof fetch;
}

export interface AuditResult {
  audit_id: string;
  status: 'COMPLETED' | 'BLOCKED_PROMPT_INJECTION' | 'UNREADABLE_PDF';
  source_text: string;
  page_count: number;
  vendor_name: string;
  subprocessors: string[];
  contract_type: ContractType;
  risk_score: number;
  risk_band: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL' | 'BLOCKED_INJECTION' | 'UNREADABLE_PDF';
  extraction_warning?: string;
  injection_scan: InjectionScanResult;
  verified_clauses: VerifiedClause[];
  rejected_quotes: RejectedQuote[];
  redlines: RedlineSuggestion[];
  vendor_intel: {
    numinous: NuminousIntel | null;
    alpharidge: AlphaRidgeIntel | null;
    desearch: DesearchIntel | null;
  };
  chain_anchor: ChainAnchor | null;
  vault: VaultArtifact;
  subnet_hops: SubnetHopResult[];
  receipt: AuditReceipt;
  docx_base64: string | null;
  docx_filename: string | null;
  privacy_split_log: {
    raw_text_sent_to: string[];
    scrubbed_clauses_sent_to: string[];
    vendor_name_only_sent_to: string[];
    hash_only_sent_to: string[];
  };
  disclaimer: string;
}

export interface ExtractedDocument {
  visibleText: string;
  pageCount: number;
  isPdf: boolean;
  rawPdfOperators: string[];
  metadataText: string;
  annotationText: string;
  warnings: string[];
  extractionLowConfidence?: boolean;
  extractionReason?: string;
}
