'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FileCheck2, Menu, X } from 'lucide-react';
import { useState } from 'react';

const NAV_ITEMS = [
  { href: '/', label: 'Workbench' },
  { href: '/judge', label: 'Judge Path' },
  { href: '/attack-lab', label: 'Attack Lab' },
  { href: '/benchmark', label: 'Benchmark' },
  { href: '/verify', label: 'Verify' },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-paper/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 text-ink hover:opacity-80 transition-opacity">
          <span className="flex h-8 w-8 items-center justify-center rounded-md border border-rule-strong bg-vellum">
            <FileCheck2 className="h-4 w-4 text-emerald" strokeWidth={2} />
          </span>
          <span className="font-serif text-xl font-semibold tracking-tight">Countermark</span>
        </Link>

        <nav className="hidden md:flex items-center gap-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-ink text-vellum'
                    : 'text-muted hover:bg-vellum hover:text-ink'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-2">
          <Link
            href="/judge"
            className="rounded-md border border-emerald/40 bg-emerald-bg px-3 py-1.5 text-xs font-semibold text-emerald hover:bg-emerald hover:text-vellum transition-colors"
          >
            30s Judge Check
          </Link>
        </div>

        <button
          type="button"
          className="inline-flex md:hidden h-9 w-9 items-center justify-center rounded-md border border-rule bg-vellum text-ink"
          aria-label="Toggle navigation menu"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-rule bg-vellum px-4 py-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={`rounded-md px-3 py-2 text-sm font-medium ${
                    active ? 'bg-ink text-vellum' : 'text-ink hover:bg-paper'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
