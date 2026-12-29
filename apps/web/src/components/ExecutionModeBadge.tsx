import type { ExecutionMode } from '@countermark/core/browser';

export function ExecutionModeBadge({ mode }: { mode: ExecutionMode | string }) {
  const styles: Record<string, { label: string; cls: string }> = {
    LIVE_KEYLESS: {
      label: 'LIVE KEYLESS',
      cls: 'border-emerald/35 bg-emerald-bg text-emerald',
    },
    LIVE_API_KEY: {
      label: 'LIVE API KEY',
      cls: 'border-emerald/35 bg-emerald-bg text-emerald',
    },
    LOCAL_SHA256_STAGED: {
      label: 'LOCAL SHA-256 STAGED',
      cls: 'border-amber/35 bg-amber-bg text-amber',
    },
    NOT_CONFIGURED: {
      label: 'NOT CONFIGURED',
      cls: 'border-rule-strong bg-paper text-muted',
    },
    UPSTREAM_ERROR: {
      label: 'UPSTREAM ERROR',
      cls: 'border-redline/35 bg-redline-bg text-redline',
    },
    CONFIGURED_READY: {
      label: 'KEY READY',
      cls: 'border-emerald/35 bg-emerald-bg text-emerald',
    },
  };
  const cfg = styles[mode] ?? {
    label: String(mode),
    cls: 'border-rule-strong bg-paper text-muted',
  };

  return (
    <span
      className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-[10px] font-medium tracking-wide ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}
