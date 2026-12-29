import type { ContractType, Severity, TrapCategory } from '@countermark/core/browser';

export const CLAUSE_HUMAN_TITLES: Record<TrapCategory, string> = {
  ai_training_rights: 'AI Model Training on Your Data',
  derived_outputs_ownership: 'Vendor Claims Your Derived Outputs',
  unlimited_indemnity: 'Unlimited Indemnification Exposure',
  premature_ip_transfer: 'IP Transfers Before You Get Paid',
  predatory_payment_terms: 'Delayed or Conditional Payment',
  unilateral_termination_no_kill_fee: 'Cancel Anytime With No Kill Fee',
  auto_renewal_escalation: 'Auto-Renewal With Steep Price Hike',
  asymmetric_liability_cap: 'One-Sided Liability Cap',
  non_compete_overreach: 'Overbroad Industry Non-Compete',
  asymmetric_venue_arbitration: 'One-Sided Legal Venue',
};

export const SEVERITY_HUMAN_LABELS: Record<Severity, string> = {
  CRITICAL: 'Critical',
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
};

export const CONTRACT_TYPE_LABELS: Record<ContractType, string> = {
  vendor_ai_dpa: 'AI Data Processing Addendum',
  vendor_cloud_msa: 'Cloud Master Services Agreement',
  vendor_api_tos: 'API Terms of Service',
  freelance_agency: 'Freelance & Agency SOW',
  unknown: 'Commercial Agreement',
};

export function getClauseTitle(category: TrapCategory): string {
  return CLAUSE_HUMAN_TITLES[category] ?? category.replace(/_/g, ' ');
}
