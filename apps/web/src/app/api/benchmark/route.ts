import { NextResponse } from 'next/server';
import { loadJsonFile, loadTosDriftData } from '@/lib/server-data';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const vendors = loadJsonFile<Array<Record<string, unknown>>>('data/benchmark/vendors/vendors.json', []);
  const freelance = loadJsonFile<Array<Record<string, unknown>>>('data/benchmark/freelance/contracts.json', []);
  const attacks = loadJsonFile<Array<Record<string, unknown>>>('data/benchmark/attacks/attacks.json', []);
  const costBenchmark = loadJsonFile<Record<string, unknown> | null>('evidence/cost-benchmark.json', null);
  const ablationReport = loadJsonFile<Record<string, unknown> | null>('evidence/ablation-report.json', null);
  const tosDrift = loadTosDriftData();

  return NextResponse.json({
    corpus: {
      vendor_count: vendors.length,
      freelance_count: freelance.length,
      attack_count: attacks.length,
      vendors,
      freelance,
    },
    tos_drift: tosDrift,
    cost_benchmark: costBenchmark,
    ablation_report: ablationReport,
  });
}
