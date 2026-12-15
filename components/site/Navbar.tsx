"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Menu, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { NavbarAuthSlot } from "./NavbarAuthSlot";

const NAV_ITEMS = [
  { id: "gioi-thieu", href: "/#gioi-thieu", label: "Giới thiệu" },
  { id: "thanh-vien", href: "/#thanh-vien", label: "Thành viên" },
  { id: "san-pham-mau", href: "/#san-pham-mau", label: "Sản phẩm mẫu" },
  { id: "dich-vu", href: "/#dich-vu", label: "Dịch vụ & Giá" },
  { id: "gui-yeu-cau", href: "/#gui-yeu-cau", label: "Gửi yêu cầu" },
];

export function Navbar() {
  const [isHome, setIsHome] = useState(false);
  const [progress, setProgress] = useState(0);
  const [activeId, setActiveId] = useState("#gioi-thieu");
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onHome = window.location.pathname === "/";
    setIsHome(onHome);
    const ids = NAV_ITEMS.map((item) => item.id);

    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      setProgress(max > 0 ? Math.min(100, (doc.scrollTop / max) * 100) : 0);

      if (!onHome) return;

      // Dynamically query sections on scroll so Suspense-streamed sections are always tracked
      const triggerY = window.innerHeight * 0.35;
      let current = `#${ids[0]}`;
      for (const id of ids) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= triggerY) {
          current = `#${id}`;
        }
      }
      setActiveId(current);
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed left-0 top-0 z-50 h-[3px] bg-gradient-to-r from-[var(--brand-a1)] via-[var(--brand-a3)] to-[var(--brand-a4)] transition-[width] duration-75"
        style={{ width: `${progress}%` }}
      />

      <header className="fixed inset-x-0 top-3.5 z-40 flex justify-center px-3">
        <div className="w-full max-w-5xl">
          <nav
            aria-label="Điều hướng chính"
            className="flex items-center justify-between gap-2 rounded-full border border-[var(--brand-line)] bg-[var(--brand-bar)] px-3 py-1.5 shadow-[0_12px_36px_-14px_rgba(7,6,26,0.85)] backdrop-blur-xl"
          >
            <Link
              href={isHome ? "#gioi-thieu" : "/"}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-full px-2.5 font-display text-sm font-extrabold tracking-tight text-[var(--brand-tx)] transition-colors hover:text-[var(--brand-a4)] sm:text-base"
            >
              <span className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-[var(--brand-a1)] to-[var(--brand-a3)] text-white shadow-[0_0_16px_var(--brand-glow)]">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <span>3D&amp;Slide Studio</span>
            </Link>

            <div className="hidden items-center gap-1 lg:flex">
              {NAV_ITEMS.map((item) => {
                const isActive = isHome && activeId === `#${item.id}`;
                return (
                  <Link
                    key={item.href}
                    href={isHome ? `#${item.id}` : item.href}
                    className={cn(
                      "inline-flex min-h-[40px] items-center rounded-full px-3.5 text-sm font-medium transition-all duration-200 whitespace-nowrap",
                      isActive
                        ? "bg-[var(--brand-a4)] text-[var(--brand-ink)] font-semibold shadow-sm"
                        : "text-[var(--brand-tx)]/85 hover:bg-white/10 hover:text-[var(--brand-tx)]",
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <NavbarAuthSlot />

              <button
                type="button"
                aria-expanded={mobileOpen}
                aria-controls="mobile-nav-menu"
                aria-label={mobileOpen ? "Đóng menu" : "Mở menu"}
                onClick={() => setMobileOpen((prev) => !prev)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--brand-line)] bg-white/5 text-[var(--brand-tx)] transition-colors hover:bg-white/10 lg:hidden"
              >
                {mobileOpen ? (
                  <X className="h-5 w-5" />
                ) : (
                  <Menu className="h-5 w-5" />
                )}
              </button>
            </div>
          </nav>

          {mobileOpen && (
            <div
              id="mobile-nav-menu"
              className="mt-2 flex flex-col gap-1.5 rounded-3xl border border-[var(--brand-line)] bg-[var(--brand-bar)] p-3 shadow-2xl backdrop-blur-xl lg:hidden"
            >
              {NAV_ITEMS.map((item) => {
                const isActive = isHome && activeId === `#${item.id}`;
                return (
                  <Link
                    key={item.href}
                    href={isHome ? `#${item.id}` : item.href}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "flex min-h-[46px] items-center justify-between rounded-2xl px-4 text-base font-medium transition-colors",
                      isActive
                        ? "bg-[var(--brand-a4)] font-semibold text-[var(--brand-ink)]"
                        : "text-[var(--brand-tx)] hover:bg-white/10",
                    )}
                  >
                    <span>{item.label}</span>
                    <span className="text-xs opacity-60">→</span>
                  </Link>
                );
              })}

              <NavbarAuthSlot
                mobile
                onNavigate={() => setMobileOpen(false)}
              />
            </div>
          )}
        </div>
      </header>
    </>
  );
}
