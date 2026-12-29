#!/usr/bin/env node
import readline from 'node:readline';
import {
  extractDocument,
  querySn6NuminousGraph,
  querySn45AlphaRidgeFeed,
  runContractAudit,
  scanForPromptInjection,
  searchSn22DesearchOsint,
  verifyAuditReceipt,
  type AuditReceipt,
  type TrapCategory,
} from '@countermark/core';

export const MCP_TOOLS = [
  {
    name: 'audit_contract',
    description:
      'Run the full Countermark 6+1 Bittensor privacy-split contract audit with 3 mechanical verification gates and Word Track-Changes .docx generation.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Raw contract text to audit.' },
        pdf_base64: { type: 'string', description: 'Optional base64-encoded PDF bytes.' },
        vendor_name: { type: 'string', description: 'Vendor or client entity name for OSINT lookup.' },
        subprocessors: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional list of DPA subprocessors.',
        },
        allow_live_network: { type: 'boolean', default: true },
      },
      required: ['vendor_name'],
    },
  },
  {
    name: 'verify_receipt',
    description:
      'Offline RFC-8785 canonical SHA-256 and exact-quote offset verifier for any Countermark audit receipt.',
    inputSchema: {
      type: 'object',
      properties: {
        receipt: { type: 'object', description: 'AuditReceipt JSON object.' },
        source_text: { type: 'string', description: 'Optional original contract text for offset/hash checks.' },
      },
      required: ['receipt'],
    },
  },
  {
    name: 'check_vendor_risk',
    description:
      'Query vendor-only OSINT across SN6 Numinous (corporate graph), SN45 AlphaRidge (verified news), and plug-and-play SN22 Desearch (if configured).',
    inputSchema: {
      type: 'object',
      properties: {
        vendor_name: { type: 'string' },
        subprocessors: { type: 'array', items: { type: 'string' } },
        trap_categories: { type: 'array', items: { type: 'string' } },
      },
      required: ['vendor_name'],
    },
  },
  {
    name: 'scan_prompt_injection',
    description:
      'Run Gate 3 deterministic pre-TEE prompt-injection firewall against plain text or base64 PDF (white-on-white, micro-font, zero-opacity, Unicode smuggling, overrides).',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string' },
        pdf_base64: { type: 'string' },
      },
    },
  },
] as const;

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: unknown;
  error?: { code: number; message: string };
}

export async function handleMcpRequest(req: JsonRpcRequest): Promise<JsonRpcResponse | null> {
  const id = req.id ?? null;

  if (req.method === 'notifications/initialized') {
    return null;
  }

  if (req.method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'countermark-mcp', version: '1.0.0' },
      },
    };
  }

  if (req.method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: { tools: MCP_TOOLS },
    };
  }

  if (req.method === 'tools/call') {
    const name = String(req.params?.name ?? '');
    const args = (req.params?.arguments ?? {}) as Record<string, unknown>;

    try {
      let data: unknown;
      if (name === 'audit_contract') {
        data = await runContractAudit({
          text: typeof args.text === 'string' ? args.text : undefined,
          pdf_base64: typeof args.pdf_base64 === 'string' ? args.pdf_base64 : undefined,
          vendor_name: typeof args.vendor_name === 'string' ? args.vendor_name : 'Unspecified Vendor',
          subprocessors: Array.isArray(args.subprocessors) ? (args.subprocessors as string[]) : [],
          allow_live_network: typeof args.allow_live_network === 'boolean' ? args.allow_live_network : true,
        });
      } else if (name === 'verify_receipt') {
        data = verifyAuditReceipt(
          args.receipt as AuditReceipt,
          typeof args.source_text === 'string' ? args.source_text : undefined
        );
      } else if (name === 'check_vendor_risk') {
        const vendor = String(args.vendor_name ?? '');
        const subs = Array.isArray(args.subprocessors) ? (args.subprocessors as string[]) : [];
        const cats = Array.isArray(args.trap_categories) ? (args.trap_categories as TrapCategory[]) : [];
        const [sn6, sn45, sn22] = await Promise.all([
          querySn6NuminousGraph({ entities: [vendor, ...subs] }),
          querySn45AlphaRidgeFeed({ vendorName: vendor, subprocessors: subs }),
          searchSn22DesearchOsint({ vendorName: vendor, trapCategories: cats }),
        ]);
        data = { vendor, subprocessors: subs, hops: [sn6, sn45, sn22] };
      } else if (name === 'scan_prompt_injection') {
        const doc = extractDocument({
          text: typeof args.text === 'string' ? args.text : undefined,
          pdfBuffer: typeof args.pdf_base64 === 'string' ? Buffer.from(args.pdf_base64, 'base64') : undefined,
        });
        data = scanForPromptInjection(doc);
      } else {
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32601, message: `Unknown tool: ${name}` },
        };
      }

      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        },
      };
    } catch (err) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32000, message: err instanceof Error ? err.message : String(err) },
      };
    }
  }

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Unsupported method: ${req.method}` },
  };
}

function startStdioServer(): void {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const req = JSON.parse(trimmed) as JsonRpcRequest;
      const resp = await handleMcpRequest(req);
      if (resp) process.stdout.write(`${JSON.stringify(resp)}\n`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: `Parse error: ${msg}` } })}\n`
      );
    }
  });
}

// Only bind stdio when executed directly as a CLI script
if (process.argv[1] && (process.argv[1].endsWith('/index.js') || process.argv[1].endsWith('/index.ts'))) {
  startStdioServer();
}
