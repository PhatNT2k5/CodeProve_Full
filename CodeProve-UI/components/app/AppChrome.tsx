"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LanguageToggle, ThemeToggle } from "@/components/ui/Toggles";
import { clearSession, getStoredUser, type AuthUser } from "@/lib/api";
import { getAppCopy } from "@/lib/app-i18n";
import { useI18n } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";

export function Sym({
  name,
  className = "",
  fill = false,
  style,
}: {
  name: string;
  className?: string;
  fill?: boolean;
  style?: React.CSSProperties;
}) {
  return (
    <span
      aria-hidden="true"
      style={style}
      className={`material-symbols-outlined ${fill ? "fill" : ""} ${className}`}
    >
      {name}
    </span>
  );
}

const topLinks = [
  { key: "dashboard", href: "/dashboard" },
  { key: "workspace", href: "/workspace" },
  { key: "insights", href: "/insights" },
] as const;

export function AppTopNav() {
  const pathname = usePathname();
  const { locale } = useI18n();
  const copy = getAppCopy(locale);

  return (
    <header className="sticky top-0 z-50 flex h-16 flex-none items-center justify-between border-b border-outline-variant/60 bg-background/75 px-5 backdrop-blur-xl md:px-12">
      <div className="flex items-center gap-8">
        <Link
          href="/dashboard"
          className="font-headline-lg-mobile text-headline-lg-mobile font-bold tracking-tighter text-on-surface"
        >
          Code<span className="text-primary">Prove</span>
        </Link>
        <nav className="hidden items-center gap-6 md:flex">
          {topLinks.map((link) => {
            const active = pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`py-1 font-body-md text-body-md transition-colors ${
                  active
                    ? "border-b-2 border-primary text-primary"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {copy.nav[link.key]}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="flex items-center gap-3">
        <button
          aria-label={copy.nav.search}
          className="hidden h-9 w-9 cursor-pointer items-center justify-center text-on-surface-variant transition-colors hover:text-primary sm:flex"
        >
          <Sym name="search" className="text-[20px]" />
        </button>
        <LanguageToggle />
        <ThemeToggle />
        <button
          aria-label={copy.nav.notifications}
          className="flex h-9 w-9 cursor-pointer items-center justify-center text-on-surface-variant transition-colors hover:text-primary"
        >
          <Sym name="notifications" className="text-[20px]" />
        </button>
        <UserMenu />
      </div>
    </header>
  );
}

export function UserMenu() {
  const { locale } = useI18n();
  const copy = getAppCopy(locale);
  const { theme, toggleTheme } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const tx = copy.userMenu;
  const links = [
    { icon: "account_circle", label: tx.profile, href: "/dashboard" },
    { icon: "extension", label: tx.integrations, href: "#" },
    { icon: "settings", label: tx.settings, href: "#" },
  ];
  const secondaryLinks = [
    { icon: "groups", label: tx.community, href: "#" },
    { icon: "help", label: tx.help, href: "#" },
  ];

  useEffect(() => {
    setUser(getStoredUser());
  }, [pathname]);

  useEffect(() => {
    if (!open) return;

    const onDown = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function signOut() {
    setOpen(false);
    clearSession();
    router.push("/login");
  }

  const itemCls =
    "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface";

  if (!user) {
    return (
      <Link
        href="/login"
        className="rounded-pill border border-outline-variant/70 px-3 py-1.5 font-label-mono text-label-mono text-on-surface-variant transition-colors hover:border-primary hover:text-primary"
      >
        {copy.nav.login}
      </Link>
    );
  }

  const initials =
    user.full_name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "CP";

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={copy.nav.accountMenu}
        className={`flex h-8 w-8 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-on-primary transition-shadow ${
          open ? "ring-2 ring-primary/40 ring-offset-2 ring-offset-background" : ""
        }`}
      >
        {initials}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-11 z-50 w-72 origin-top-right animate-fade-up rounded-2xl border border-outline-variant/60 bg-surface-container-low/95 p-2 shadow-card backdrop-blur-xl"
        >
          <div className="flex items-center gap-3 px-2 pb-3 pt-2">
            <div className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-gradient-to-br from-primary to-secondary-container text-sm font-bold text-on-primary">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-on-surface">{user.full_name}</p>
              <p className="truncate text-xs text-on-surface-variant">{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            className="mb-1 flex w-full items-center justify-between gap-2 rounded-xl bg-gradient-to-r from-primary to-secondary-container px-3 py-2.5 text-sm font-semibold text-on-primary transition-opacity hover:opacity-95"
          >
            <span className="flex items-center gap-2">
              <Sym name="workspace_premium" fill className="text-[19px]" />
              {tx.upgrade}
            </span>
            <span className="rounded-full bg-white/25 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
              PRO
            </span>
          </button>

          <div className="p-1">
            {links.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className={itemCls}
              >
                <Sym name={link.icon} className="text-[20px]" />
                {link.label}
              </Link>
            ))}
          </div>

          <div className="my-1 h-px bg-outline-variant/50" />

          <div className="p-1">
            {secondaryLinks.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className={itemCls}
              >
                <Sym name={link.icon} className="text-[20px]" />
                {link.label}
              </Link>
            ))}

            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={theme === "dark"}
              onClick={toggleTheme}
              className={`${itemCls} w-full justify-between`}
            >
              <span className="flex items-center gap-3">
                <Sym name="dark_mode" className="text-[20px]" />
                {tx.darkMode}
              </span>
              <span
                className={`relative inline-flex h-5 w-9 flex-none items-center rounded-full transition-colors ${
                  theme === "dark" ? "bg-primary" : "bg-outline-variant"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    theme === "dark" ? "translate-x-4" : "translate-x-0.5"
                  }`}
                />
              </span>
            </button>
          </div>

          <div className="my-1 h-px bg-outline-variant/50" />

          <div className="p-1">
            <button
              role="menuitem"
              onClick={signOut}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-error transition-colors hover:bg-error/10"
            >
              <Sym name="logout" className="text-[20px]" />
              {tx.signOut}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function AppFooter() {
  const { locale } = useI18n();
  const copy = getAppCopy(locale);

  return (
    <footer className="flex w-full flex-none items-center justify-between border-t border-outline-variant/60 bg-surface-container-low px-5 py-3 md:px-12">
      <span className="font-label-caps text-label-caps uppercase tracking-[0.15em] text-primary">
        CodeProve
      </span>
      <p className="font-label-mono text-label-mono text-on-surface-variant/60">
        {copy.nav.footer}
      </p>
    </footer>
  );
}
