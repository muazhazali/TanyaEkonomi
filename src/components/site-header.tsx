"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { T } from "./bilingual";
import { BrandMark, CloseIcon, GithubIcon, MenuIcon } from "./icons";
import { LanguageToggle, ThemeToggle } from "./theme-language";

const NAV = [
  { href: "/", en: "Chat", ms: "Sembang" },
  { href: "/datasets", en: "Datasets", ms: "Set data" },
  { href: "/about", en: "About", ms: "Tentang" },
];

const REPOSITORY_URL =
  process.env.NEXT_PUBLIC_REPOSITORY_URL || "https://github.com/";

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          aria-label="TanyaEkonomi home"
          onClick={() => setOpen(false)}
        >
          <BrandMark className="h-8 w-8" />
          <span className="flex flex-col leading-none">
            <span className="text-[15px] font-bold tracking-tight">TanyaEkonomi</span>
            <span className="mt-0.5 hidden text-[10px] font-medium uppercase tracking-[0.12em] text-muted sm:block">
              <T en="Malaysian data assistant" ms="Pembantu data Malaysia" />
            </span>
          </span>
        </Link>

        <nav className="hidden flex-1 items-center gap-1 md:flex" aria-label="Main">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive(item.href) ? "page" : undefined}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                isActive(item.href)
                  ? "bg-surface-strong text-foreground"
                  : "text-muted hover:bg-surface hover:text-foreground"
              }`}
            >
              <T en={item.en} ms={item.ms} />
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <div className="hidden items-center gap-2 sm:flex">
            <LanguageToggle />
            <ThemeToggle />
            <a
              href={REPOSITORY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-surface text-muted transition-colors hover:text-foreground"
              aria-label="GitHub repository"
              title="GitHub"
            >
              <GithubIcon />
            </a>
          </div>
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-surface text-muted md:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <CloseIcon /> : <MenuIcon />}
          </button>
        </div>
      </div>

      {open ? (
        <div
          id="mobile-nav"
          className="border-t border-border bg-background px-4 py-4 md:hidden"
        >
          <nav className="flex flex-col gap-1" aria-label="Mobile">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                aria-current={isActive(item.href) ? "page" : undefined}
                className={`rounded-md px-3 py-3 text-sm font-medium ${
                  isActive(item.href)
                    ? "bg-surface-strong text-foreground"
                    : "text-muted hover:bg-surface hover:text-foreground"
                }`}
              >
                <T en={item.en} ms={item.ms} />
              </Link>
            ))}
          </nav>
          <div className="mt-4 flex items-center gap-2 border-t border-border pt-4">
            <LanguageToggle />
            <ThemeToggle />
            <a
              href={REPOSITORY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto inline-flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-3 text-xs font-medium text-muted"
            >
              <GithubIcon />
              GitHub
            </a>
          </div>
        </div>
      ) : null}
    </header>
  );
}
