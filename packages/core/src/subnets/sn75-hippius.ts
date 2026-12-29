import { createHash, createHmac } from 'node:crypto';
import type { SubnetHopResult, VaultArtifact } from '../types.js';

const DEFAULT_ENDPOINT = 'https://s3.hippius.com';
const DEFAULT_REGION = 'decentralized';

function sha256Hex(data: Buffer | string): string {
  return createHash('sha256').update(data).digest('hex');
}

function hmac(key: Buffer | string, msg: string): Buffer {
  return createHmac('sha256', key).update(msg, 'utf8').digest();
}

function formatAmzDate(d: Date): { amzDate: string; dateStamp: string } {
  const iso = d.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return { amzDate: iso, dateStamp: iso.slice(0, 8) };
}

export interface Sn75Options {
  auditId: string;
  receiptJson: string;
  docxBuffer?: Buffer | null;
  endpoint?: string;
  region?: string;
  bucket?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/**
 * SN75 Hippius — Immutable Decentralized Proof Vault (S3-compatible via pure AWS SigV4).
 * When credentials are unset, stages canonical SHA-256 locally and honestly declares
 * `LOCAL_SHA256_STAGED` (never fakes live decentralized upload).
 */
export async function storeArtifactInSn75Hippius(
  opts: Sn75Options
): Promise<SubnetHopResult<VaultArtifact>> {
  const start = Date.now();
  const checked_at = new Date().toISOString();
  const endpoint = (opts.endpoint || process.env.HIPPIUS_ENDPOINT || DEFAULT_ENDPOINT).replace(/\/+$/, '');
  const region = opts.region || process.env.HIPPIUS_REGION || DEFAULT_REGION;
  const bucket = (opts.bucket ?? process.env.HIPPIUS_BUCKET ?? '').trim();
  const accessKeyId = (opts.accessKeyId ?? process.env.HIPPIUS_ACCESS_KEY_ID ?? '').trim();
  const secretAccessKey = (opts.secretAccessKey ?? process.env.HIPPIUS_SECRET_ACCESS_KEY ?? '').trim();

  const sha256_receipt = sha256Hex(opts.receiptJson);
  const sha256_docx = opts.docxBuffer ? sha256Hex(opts.docxBuffer) : undefined;
  const key = `receipts/${opts.auditId}.json`;

  if (!bucket || !accessKeyId || !secretAccessKey) {
    const staged: VaultArtifact = {
      audit_id: opts.auditId,
      storage_mode: 'LOCAL_SHA256_STAGED',
      key,
      sha256_receipt,
      sha256_docx,
      staged_at: checked_at,
    };
    return {
      subnet_id: 'SN75',
      subnet_name: 'Hippius (Decentralized S3 Vault)',
      role: 'Immutable Canonical Proof & .docx Redline Vault',
      execution_mode: 'LOCAL_SHA256_STAGED',
      endpoint,
      latency_ms: Date.now() - start,
      cost_usd: 0,
      privacy_scope: 'HASH_AND_RECEIPT_ONLY',
      data: staged,
      note: 'HIPPIUS credentials not configured ($1 prepaid USDC/TAO unlocks 10 GB Free Starter). Artifact hashed & staged locally as LOCAL_SHA256_STAGED.',
      checked_at,
    };
  }

  const doFetch = opts.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 15000);

  try {
    const bodyBuf = Buffer.from(opts.receiptJson, 'utf8');
    const payloadHash = sha256Hex(bodyBuf);
    const parsed = new URL(`${endpoint}/${bucket}/${key}`);
    const { amzDate, dateStamp } = formatAmzDate(new Date());

    const canonicalHeaders =
      `content-type:application/json\n` +
      `host:${parsed.host}\n` +
      `x-amz-content-sha256:${payloadHash}\n` +
      `x-amz-date:${amzDate}\n`;
    const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';
    const canonicalRequest = [
      'PUT',
      parsed.pathname,
      '',
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join('\n');

    const scope = `${dateStamp}/${region}/s3/aws4_request`;
    const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256Hex(canonicalRequest)].join('\n');
    const kDate = hmac(`AWS4${secretAccessKey}`, dateStamp);
    const kRegion = hmac(kDate, region);
    const kService = hmac(kRegion, 's3');
    const kSigning = hmac(kService, 'aws4_request');
    const signature = createHmac('sha256', kSigning).update(stringToSign, 'utf8').digest('hex');
    const authorization = `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    const res = await doFetch(parsed.toString(), {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'x-amz-content-sha256': payloadHash,
        'x-amz-date': amzDate,
        Authorization: authorization,
      },
      body: bodyBuf,
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        subnet_id: 'SN75',
        subnet_name: 'Hippius (Decentralized S3 Vault)',
        role: 'Immutable Canonical Proof & .docx Redline Vault',
        execution_mode: 'UPSTREAM_ERROR',
        endpoint,
        latency_ms: Date.now() - start,
        cost_usd: 0,
        privacy_scope: 'HASH_AND_RECEIPT_ONLY',
        error: `S3 PUT HTTP ${res.status}`,
        checked_at,
      };
    }

    const artifact: VaultArtifact = {
      audit_id: opts.auditId,
      storage_mode: 'HIPPIUS_S3',
      bucket,
      key,
      sha256_receipt,
      sha256_docx,
      url: parsed.toString(),
      staged_at: checked_at,
    };

    return {
      subnet_id: 'SN75',
      subnet_name: 'Hippius (Decentralized S3 Vault)',
      role: 'Immutable Canonical Proof & .docx Redline Vault',
      execution_mode: 'LIVE_API_KEY',
      endpoint,
      latency_ms: Date.now() - start,
      cost_usd: 0,
      privacy_scope: 'HASH_AND_RECEIPT_ONLY',
      data: artifact,
      checked_at,
    };
  } catch (err) {
    return {
      subnet_id: 'SN75',
      subnet_name: 'Hippius (Decentralized S3 Vault)',
      role: 'Immutable Canonical Proof & .docx Redline Vault',
      execution_mode: 'UPSTREAM_ERROR',
      endpoint,
      latency_ms: Date.now() - start,
      cost_usd: 0,
      privacy_scope: 'HASH_AND_RECEIPT_ONLY',
      error: err instanceof Error ? err.message : String(err),
      checked_at,
    };
  } finally {
    clearTimeout(timer);
  }
}
