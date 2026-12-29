import { describe, expect, it, vi } from 'vitest';
import { extractClausesWithSn28Tee } from '../src/subnets/sn28-saygm.js';
import { generateRedlineWithSn132Kitani } from '../src/subnets/sn132-kitani.js';
import { querySn6NuminousGraph } from '../src/subnets/sn6-numinous.js';
import { querySn45AlphaRidgeFeed } from '../src/subnets/sn45-alpharidge.js';
import { fetchSn19ChainAnchor } from '../src/subnets/sn19-blockmachine.js';
import { storeArtifactInSn75Hippius } from '../src/subnets/sn75-hippius.js';
import { searchSn22DesearchOsint } from '../src/subnets/sn22-desearch.js';
import { scrubPII } from '../src/utils/pii-scrubber.js';

describe('7 Bittensor Subnet Adapters — Honest Modes, Headers & Privacy', () => {
  it('SN28 returns NOT_CONFIGURED when SAYGM_API_KEY is missing', async () => {
    const prev = process.env.SAYGM_API_KEY;
    delete process.env.SAYGM_API_KEY;
    const hop = await extractClausesWithSn28Tee({ contractText: 'Sample MSA' });
    if (prev !== undefined) process.env.SAYGM_API_KEY = prev;
    expect(hop.execution_mode).toBe('NOT_CONFIGURED');
    expect(hop.endpoint).toContain('api.saygm.com/v1/chat/completions');
    expect(hop.data).toBeUndefined();
  });

  it('SN28 parses live JSON response with Bearer auth and TEE model flag', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  clauses: [
                    {
                      clause_id: 'C-01',
                      trap_category: 'ai_training_rights',
                      severity: 'CRITICAL',
                      verbatim_quote: 'Vendor may train models on Customer Data.',
                      legal_basis: 'AI DPA',
                      plain_english_risk: 'Training risk.',
                    },
                  ],
                }),
              },
            },
          ],
          usage: { prompt_tokens: 400, completion_tokens: 120 },
        }),
        { status: 200 }
      )
    );
    const hop = await extractClausesWithSn28Tee({
      contractText: 'Vendor may train models on Customer Data.',
      apiKey: 'saygm-test-key',
      fetchImpl: mockFetch,
    });
    expect(hop.execution_mode).toBe('LIVE_API_KEY');
    expect(hop.data?.tee_attested_class).toBe(true);
    expect(hop.data?.clauses).toHaveLength(1);
    const reqInit = mockFetch.mock.calls[0][1] as RequestInit;
    expect((reqInit.headers as Record<string, string>).Authorization).toBe('Bearer saygm-test-key');
  });

  it('SN28 reports UPSTREAM_ERROR honestly on HTTP 503', async () => {
    const mockFetch = vi.fn().mockResolvedValue(new Response('Down', { status: 503 }));
    const hop = await extractClausesWithSn28Tee({
      contractText: 'test',
      apiKey: 'test',
      fetchImpl: mockFetch,
    });
    expect(hop.execution_mode).toBe('UPSTREAM_ERROR');
    expect(hop.error).toContain('503');
  });

  it('SN132 returns NOT_CONFIGURED without key and LIVE_API_KEY with key', async () => {
    const prev = process.env.KITANI_API_KEY;
    delete process.env.KITANI_API_KEY;
    const unconf = await generateRedlineWithSn132Kitani({
      clauseId: 'C-01',
      trapCategory: 'ai_training_rights',
      scrubbedClause: 'Vendor trains models.',
      vendorName: 'Acme',
    });
    if (prev !== undefined) process.env.KITANI_API_KEY = prev;
    expect(unconf.execution_mode).toBe('NOT_CONFIGURED');

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  proposed_replacement: 'Vendor shall not train models.',
                  rationale: 'Protects data.',
                  emails: {
                    collaborative: { subject: 's1', body: 'b1' },
                    firm: { subject: 's2', body: 'b2' },
                    walk_away: { subject: 's3', body: 'b3' },
                  },
                }),
              },
            },
          ],
        }),
        { status: 200 }
      )
    );
    const live = await generateRedlineWithSn132Kitani({
      clauseId: 'C-01',
      trapCategory: 'ai_training_rights',
      scrubbedClause: 'Vendor trains models.',
      vendorName: 'Acme',
      apiKey: 'kitani-test',
      fetchImpl: mockFetch,
    });
    expect(live.execution_mode).toBe('LIVE_API_KEY');
    expect(live.cost_usd).toBe(0);
    expect(live.privacy_scope).toBe('SCRUBBED_CLAUSES_ONLY');
  });

  it('SN22 sends Authorization header with NO Bearer prefix per OpenAPI spec', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          results: [
            { title: 'ToS Change Alert', url: 'https://x.com/example/status/1', snippet: 'Updated AI terms' },
          ],
        }),
        { status: 200 }
      )
    );

    const hop = await searchSn22DesearchOsint({
      vendorName: 'Acme AI',
      trapCategories: ['ai_training_rights'],
      apiKey: 'dt_raw_key_12345',
      fetchImpl: mockFetch,
    });

    expect(hop.execution_mode).toBe('LIVE_API_KEY');
    const headers = (mockFetch.mock.calls[0][1] as RequestInit).headers as Record<string, string>;
    expect(headers.Authorization).toBe('dt_raw_key_12345');
    expect(headers.Authorization.startsWith('Bearer')).toBe(false);
    expect(hop.data?.hits[0].source).toBe('x');
  });

  it('SN22 returns NOT_CONFIGURED cleanly when key is unset', async () => {
    const prev = process.env.DESEARCH_API_KEY;
    delete process.env.DESEARCH_API_KEY;
    const hop = await searchSn22DesearchOsint({
      vendorName: 'OpenAI',
      trapCategories: ['ai_training_rights'],
    });
    if (prev !== undefined) process.env.DESEARCH_API_KEY = prev;
    expect(hop.execution_mode).toBe('NOT_CONFIGURED');
  });

  it('SN6 resolves aliases (AWS -> Amazon) and reports 0 matches for private SMBs', async () => {
    const mockFetch = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            companies: [
              { entity_id: '1', name: 'Amazon', relationships: 2663, relationships_last_week: 86, latest_at: '2026-12-27T16:30:33Z' },
              { entity_id: '2', name: 'Meta', relationships: 1216, relationships_last_week: 43, latest_at: '2026-12-27T17:00:19Z' },
            ],
          }),
          { status: 200 }
        )
      )
    );
    const hit = await querySn6NuminousGraph({ entities: ['AWS'], fetchImpl: mockFetch });
    expect(hit.execution_mode).toBe('LIVE_KEYLESS');
    expect(hit.data?.matches[0].name).toBe('Amazon');
    expect(hit.data?.matches[0].matched_alias).toBe('AWS');

    const miss = await querySn6NuminousGraph({ entities: ['Tiny Freelance Studio XYZ'], fetchImpl: mockFetch });
    expect(miss.execution_mode).toBe('LIVE_KEYLESS');
    expect(miss.data?.matches).toHaveLength(0);
    expect(miss.data?.note).toContain('0 matches');
  });

  it('SN45 filters vendor items honestly and records live miner hotkey', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [
            {
              id: '101',
              hotkey: '5CiS8i17NXcoPWYFQtVzAQEMcqodzGRe6BFWjkQrsYBTNPaM',
              coldkey: '5Da3',
              category: 'tech',
              headline: 'AWS announces new DPA terms for AI customers',
              verification: 'confirmed',
              verification_status: 'corroborated',
              received_at: '2026-12-29T02:00:00Z',
              receipt: { body_sha256: 'abc123' },
            },
          ],
        }),
        { status: 200 }
      )
    );
    const hit = await querySn45AlphaRidgeFeed({ vendorName: 'AWS', fetchImpl: mockFetch });
    expect(hit.execution_mode).toBe('LIVE_KEYLESS');
    expect(hit.data?.matching_items).toHaveLength(1);
    expect(hit.data?.latest_verified_hotkey).toBe('5CiS8i17NXcoPWYFQtVzAQEMcqodzGRe6BFWjkQrsYBTNPaM');
  });

  it('SN19 parses finalized head and block header height', async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: '0xdeadbeef' }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            jsonrpc: '2.0',
            id: 2,
            result: { number: '0x95edbb', parentHash: '0x111', stateRoot: '0x222' },
          }),
          { status: 200 }
        )
      );

    const hop = await fetchSn19ChainAnchor({ fetchImpl: mockFetch });
    expect(hop.execution_mode).toBe('LIVE_KEYLESS');
    expect(hop.data?.block_number).toBe(0x95edbb);
    expect(hop.data?.block_hash).toBe('0xdeadbeef');
  });

  it('SN75 stages locally as LOCAL_SHA256_STAGED when unset and uploads with SigV4 when set', async () => {
    const staged = await storeArtifactInSn75Hippius({
      auditId: 'cm-test-1',
      receiptJson: '{"ok":true}',
      bucket: '',
      accessKeyId: '',
      secretAccessKey: '',
    });
    expect(staged.execution_mode).toBe('LOCAL_SHA256_STAGED');
    expect(staged.data?.storage_mode).toBe('LOCAL_SHA256_STAGED');

    const mockFetch = vi.fn().mockResolvedValue(new Response('', { status: 200 }));
    const live = await storeArtifactInSn75Hippius({
      auditId: 'cm-test-2',
      receiptJson: '{"ok":true}',
      bucket: 'countermark-proofs',
      accessKeyId: 'AKTEST',
      secretAccessKey: 'SKTEST',
      fetchImpl: mockFetch,
    });
    expect(live.execution_mode).toBe('LIVE_API_KEY');
    expect(live.data?.storage_mode).toBe('HIPPIUS_S3');
    const authHeader = ((mockFetch.mock.calls[0][1] as RequestInit).headers as Record<string, string>).Authorization;
    expect(authHeader).toMatch(/^AWS4-HMAC-SHA256 Credential=AKTEST\//);
  });

  it('PII scrubber redacts email, phone, SSN, EIN, IBAN, address, and named contacts', () => {
    const dirty =
      'Contact: Jane Doe at jane@acme.com, phone +1 415-555-0199, SSN 123-45-6789, EIN 12-3456789, IBAN DE89370400440532013000, 123 Market Street.';
    const res = scrubPII(dirty);
    expect(res.scrubbedText).not.toContain('jane@acme.com');
    expect(res.scrubbedText).not.toContain('123-45-6789');
    expect(res.scrubbedText).not.toContain('DE89370400440532013000');
    expect(res.scrubbedText).toContain('[EMAIL_REDACTED]');
    expect(res.scrubbedText).toContain('[SSN_REDACTED]');
    expect(res.scrubbedText).toContain('[IBAN_REDACTED]');
    expect(res.scrubbedText).toContain('[NAME_REDACTED]');
    expect(res.redactions.length).toBeGreaterThanOrEqual(5);
  });
});
