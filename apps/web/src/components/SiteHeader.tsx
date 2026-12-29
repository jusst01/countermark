'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, FileSignature, Menu, ShieldCheck, ShieldAlert, BookOpenCheck, X } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';

const TRUST_LINKS = [
  {
    href: '/verify',
    label: 'Verify a Receipt',
    desc: 'Check SHA-256 proof offline in your browser',
    icon: ShieldCheck,
  },
  {
    href: '/attack-lab',
    label: 'Prompt-Injection Defense',
    desc: '10/10 hidden PDF traps stopped pre-AI',
    icon: ShieldAlert,
  },
  {
    href: '/judge',
    label: 'Hackathon Judge Guide',
    desc: '30-second verification & rubric proof map',
    icon: BookOpenCheck,
  },
];

export function SiteHeader() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [trustOpen, setTrustOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const inTrustSection = ['/verify', '/attack-lab', '/judge'].includes(pathname);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setTrustOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-vellum/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 text-ink hover:opacity-80 transition-opacity">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-ink text-vellum">
            <FileSignature className="h-4 w-4" strokeWidth={2} />
          </span>
          <span className="font-serif text-xl font-semibold tracking-tight">Countermark</span>
        </Link>

        {/* Clean 3-item SaaS Navigation */}
        <nav className="hidden md:flex items-center gap-1" aria-label="Primary navigation">
          <Link
            href="/"
            className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
              pathname === '/'
                ? 'bg-paper text-ink'
                : 'text-muted hover:text-ink hover:bg-paper/60'
            }`}
          >
            Review Contract
          </Link>
          <Link
            href="/benchmark"
            className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
              pathname === '/benchmark'
                ? 'bg-paper text-ink'
                : 'text-muted hover:text-ink hover:bg-paper/60'
            }`}
          >
            Vendor Watch
          </Link>

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setTrustOpen((v) => !v)}
              aria-expanded={trustOpen}
              className={`inline-flex items-center gap-1 rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
                inTrustSection || trustOpen
                  ? 'bg-paper text-ink'
                  : 'text-muted hover:text-ink hover:bg-paper/60'
              }`}
            >
              Trust & Proof
              <ChevronDown className={`h-3.5 w-3.5 transition-transform ${trustOpen ? 'rotate-180' : ''}`} />
            </button>

            {trustOpen && (
              <div className="absolute right-0 mt-2 w-72 rounded-lg border border-rule bg-vellum p-1.5 shadow-lg">
                {TRUST_LINKS.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setTrustOpen(false)}
                      className={`flex items-start gap-2.5 rounded-md p-2.5 transition-colors ${
                        active ? 'bg-paper' : 'hover:bg-paper/70'
                      }`}
                    >
                      <Icon className="h-4 w-4 text-emerald shrink-0 mt-0.5" />
                      <div className="space-y-0.5">
                        <p className="text-xs font-semibold text-ink">{item.label}</p>
                        <p className="text-[11px] leading-snug text-muted">{item.desc}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </nav>

        <button
          type="button"
          className="inline-flex md:hidden h-9 w-9 items-center justify-center rounded-md border border-rule bg-paper text-ink"
          aria-label="Toggle navigation menu"
          onClick={() => setMobileOpen((v) => !v)}
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-rule bg-vellum px-4 py-3 md:hidden space-y-3">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className={`rounded-md px-3 py-2 text-sm font-medium ${
                pathname === '/' ? 'bg-paper text-ink' : 'text-ink hover:bg-paper/60'
              }`}
            >
              Review Contract
            </Link>
            <Link
              href="/benchmark"
              onClick={() => setMobileOpen(false)}
              className={`rounded-md px-3 py-2 text-sm font-medium ${
                pathname === '/benchmark' ? 'bg-paper text-ink' : 'text-ink hover:bg-paper/60'
              }`}
            >
              Vendor Watch
            </Link>
          </nav>
          <div className="border-t border-rule pt-2 space-y-1">
            <p className="px-3 text-[11px] font-medium text-muted">Trust & Proof</p>
            {TRUST_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="block rounded-md px-3 py-2 text-sm text-ink hover:bg-paper/60"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
