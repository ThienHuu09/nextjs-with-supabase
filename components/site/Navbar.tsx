"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Instagram,
  Layers,
  LayoutGrid,
  MailPlus,
  Menu,
  Send,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useDeviceType } from "@/lib/hooks/useDeviceType";
import { cn } from "@/lib/utils";
import { FeedbackModal } from "./FeedbackModal";
import { NavbarAuthSlot } from "./NavbarAuthSlot";

const NAV_ITEMS = [
  { id: "gioi-thieu", href: "/#gioi-thieu", label: "Giới thiệu", icon: Sparkles },
  { id: "thanh-vien", href: "/#thanh-vien", label: "Thành viên", icon: Users },
  {
    id: "san-pham-mau",
    href: "/#san-pham-mau",
    label: "Sản phẩm mẫu",
    icon: LayoutGrid,
  },
  { id: "dich-vu", href: "/#dich-vu", label: "Dịch vụ & Giá", icon: Layers },
  { id: "gui-yeu-cau", href: "/#gui-yeu-cau", label: "Gửi yêu cầu", icon: Send },
];

export function Navbar() {
  const { isMobile, mounted } = useDeviceType();
  const [isHome, setIsHome] = useState(false);
  const [progress, setProgress] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [activeId, setActiveId] = useState("#gioi-thieu");
  const [sideNavOpen, setSideNavOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  // Close mobile drawer automatically if viewport transitions to desktop
  useEffect(() => {
    if (mounted && !isMobile && sideNavOpen) {
      setSideNavOpen(false);
    }
  }, [mounted, isMobile, sideNavOpen]);

  // Lock body scroll & handle Escape when left side overlay is open
  useEffect(() => {
    if (!sideNavOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSideNavOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [sideNavOpen]);

  useEffect(() => {
    const onHome = window.location.pathname === "/";
    setIsHome(onHome);
    const ids = NAV_ITEMS.map((item) => item.id);

    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      setProgress(max > 0 ? Math.min(100, (doc.scrollTop / max) * 100) : 0);
      setScrolled(doc.scrollTop > 20);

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

  // Before client hydration completes, fall back to responsive Tailwind breakpoints (md:).
  // After mount, switch strictly based on useDeviceType() detection.
  const showMobileBar = mounted ? isMobile : undefined;

  return (
    <>
      {/* Scroll progress indicator */}
      <div
        aria-hidden="true"
        className="fixed left-0 top-0 z-50 h-[3px] bg-gradient-to-r from-[var(--brand-a1)] via-[var(--brand-a3)] to-[var(--brand-a4)] transition-[width] duration-75"
        style={{ width: `${progress}%` }}
      />

      <header className="fixed inset-x-0 top-3 z-40 flex justify-center px-3 sm:px-4">
        {/* MOBILE HOMEBAR (compact, with left-overlay trigger + Feedback mailbox + Cart) */}
        <div
          className={cn(
            "w-full max-w-md",
            showMobileBar === undefined
              ? "md:hidden"
              : showMobileBar
                ? "block"
                : "hidden",
          )}
        >
          <nav
            aria-label="Điều hướng di động"
            className={cn(
              "flex items-center justify-between gap-2 rounded-full border border-[var(--brand-line)] px-2 py-1.5 backdrop-blur-xl transition-all duration-300",
              scrolled
                ? "bg-[#0B0A24]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_14px_34px_-12px_rgba(4,3,18,0.95)]"
                : "bg-[var(--brand-bar)] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_10px_28px_-12px_rgba(7,6,26,0.85)]",
            )}
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-expanded={sideNavOpen}
                aria-controls="mobile-side-nav"
                aria-label="Mở menu điều hướng"
                onClick={() => setSideNavOpen(true)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--brand-line)] bg-white/[0.06] text-[var(--brand-tx)] transition-colors hover:border-[var(--brand-a4)] hover:bg-white/10"
              >
                <Menu className="h-5 w-5" />
              </button>

              <Link
                href={isHome ? "#gioi-thieu" : "/"}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full px-1.5 font-display text-sm font-extrabold tracking-tight text-[var(--brand-tx)]"
              >
                <span className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-[var(--brand-a1)] to-[var(--brand-a3)] text-white shadow-[0_0_14px_var(--brand-glow)]">
                  <Sparkles className="h-3.5 w-3.5" />
                </span>
                <span className="whitespace-nowrap">3D&amp;Slide</span>
              </Link>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFeedbackOpen(true)}
                aria-label="Mở hòm thư góp ý ẩn danh"
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--brand-a3)]/45 bg-gradient-to-r from-[rgba(91,75,239,0.28)] to-[rgba(169,155,255,0.16)] px-3 text-xs font-bold text-[var(--brand-a4)] shadow-[0_0_18px_-6px_var(--brand-glow)] transition-all hover:border-[var(--brand-a4)] hover:text-white"
              >
                <MailPlus className="h-3.5 w-3.5" />
                <span>Góp ý</span>
              </button>

              <NavbarAuthSlot compactCartOnly />
            </div>
          </nav>
        </div>

        {/* DESKTOP (PC) NAVIGATION BAR */}
        <div
          className={cn(
            "w-full max-w-6xl",
            showMobileBar === undefined
              ? "hidden md:block"
              : !showMobileBar
                ? "block"
                : "hidden",
          )}
        >
          <nav
            aria-label="Điều hướng chính"
            className={cn(
              "flex items-center justify-between gap-2 rounded-full border border-[var(--brand-line)] px-3 py-1.5 backdrop-blur-xl transition-all duration-300",
              scrolled
                ? "bg-[#0B0A24]/88 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_18px_46px_-16px_rgba(4,3,18,0.95)]"
                : "bg-[var(--brand-bar)] shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_12px_36px_-14px_rgba(7,6,26,0.85)]",
            )}
          >
            {/* Brand */}
            <Link
              href={isHome ? "#gioi-thieu" : "/"}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full px-2 font-display text-sm font-extrabold tracking-tight text-[var(--brand-tx)] transition-colors hover:text-[var(--brand-a4)] lg:text-base"
            >
              <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-[var(--brand-a1)] to-[var(--brand-a3)] text-white shadow-[0_0_18px_var(--brand-glow)]">
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="whitespace-nowrap">3D&amp;Slide Studio</span>
            </Link>

            {/* Segmented Nav Pill */}
            <div className="flex items-center gap-0.5 rounded-full border border-white/[0.08] bg-white/[0.04] p-1">
              {NAV_ITEMS.map((item) => {
                const isActive = isHome && activeId === `#${item.id}`;
                return (
                  <Link
                    key={item.href}
                    href={isHome ? `#${item.id}` : item.href}
                    className={cn(
                      "inline-flex min-h-[36px] items-center rounded-full px-2.5 text-xs font-medium whitespace-nowrap transition-all duration-200 xl:px-3.5 xl:text-sm",
                      isActive
                        ? "bg-[var(--brand-a4)] font-semibold text-[var(--brand-ink)] shadow-[0_4px_14px_-4px_var(--brand-a3)]"
                        : "text-[var(--brand-tx)]/80 hover:bg-white/[0.08] hover:text-white",
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </div>

            {/* Right Actions: Feedback Mailbox + Cart + Auth */}
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFeedbackOpen(true)}
                aria-label="Mở hòm thư góp ý ẩn danh"
                className="group inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--brand-a3)]/45 bg-gradient-to-r from-[rgba(91,75,239,0.24)] to-[rgba(169,155,255,0.14)] px-3 text-xs font-bold text-[var(--brand-a4)] shadow-[0_0_20px_-8px_var(--brand-glow)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--brand-a4)] hover:bg-[var(--brand-a4)] hover:text-[var(--brand-ink)] xl:px-3.5"
              >
                <MailPlus className="h-4 w-4 transition-transform duration-200 group-hover:scale-110" />
                <span className="whitespace-nowrap">
                  <span className="hidden xl:inline">Hòm thư góp ý</span>
                  <span className="xl:hidden">Góp ý</span>
                </span>
              </button>

              <NavbarAuthSlot />
            </div>
          </nav>
        </div>
      </header>

      {/* MOBILE LEFT SIDE NAVIGATION OVERLAY */}
      <div
        aria-hidden={!sideNavOpen}
        className={cn(
          "fixed inset-0 z-[60] transition-opacity duration-300",
          sideNavOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0",
        )}
      >
        {/* Blurred backdrop */}
        <div
          onClick={() => setSideNavOpen(false)}
          className="absolute inset-0 bg-[#040312]/72 backdrop-blur-sm"
        />

        {/* Slide-in Left Overlay Panel */}
        <aside
          id="mobile-side-nav"
          aria-label="Menu bên trái"
          className={cn(
            "absolute inset-y-0 left-0 flex w-[min(82vw,310px)] flex-col border-r border-[var(--brand-line)] bg-[#090822]/96 p-4 shadow-[20px_0_60px_-15px_rgba(4,3,18,0.95)] backdrop-blur-2xl transition-transform duration-300 ease-out",
            sideNavOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          {/* Drawer Header */}
          <div className="flex items-center justify-between border-b border-[var(--brand-line)] pb-3.5">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-2xl bg-gradient-to-br from-[var(--brand-a1)] to-[var(--brand-a3)] text-white shadow-[0_0_18px_var(--brand-glow)]">
                <Sparkles className="h-4 w-4" />
              </span>
              <div>
                <div className="font-display text-sm font-extrabold text-white">
                  3D&amp;Slide Studio
                </div>
                <div className="text-[11px] text-[var(--brand-mu)]">
                  Điều hướng nhanh
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSideNavOpen(false)}
              aria-label="Đóng menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--brand-line)] bg-white/5 text-[var(--brand-mu)] transition-colors hover:bg-white/15 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Drawer Body */}
          <div className="mt-4 flex flex-1 flex-col overflow-y-auto">
            <div className="space-y-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = isHome && activeId === `#${item.id}`;
                return (
                  <Link
                    key={item.href}
                    href={isHome ? `#${item.id}` : item.href}
                    onClick={() => setSideNavOpen(false)}
                    className={cn(
                      "flex min-h-[46px] items-center justify-between rounded-2xl px-3.5 text-sm font-medium transition-all",
                      isActive
                        ? "bg-[var(--brand-a4)] font-bold text-[var(--brand-ink)] shadow-[0_6px_18px_-6px_var(--brand-a3)]"
                        : "text-[var(--brand-tx)]/90 hover:bg-white/[0.08] hover:text-white",
                    )}
                  >
                    <span className="flex items-center gap-3">
                      <Icon
                        className={cn(
                          "h-4 w-4",
                          isActive
                            ? "text-[var(--brand-ink)]"
                            : "text-[var(--brand-a3)]",
                        )}
                      />
                      <span>{item.label}</span>
                    </span>
                    <span className="text-xs opacity-60">→</span>
                  </Link>
                );
              })}
            </div>

            {/* Feedback Mailbox Card inside Left Overlay */}
            <button
              type="button"
              onClick={() => {
                setSideNavOpen(false);
                setFeedbackOpen(true);
              }}
              className="mt-4 flex items-center gap-3 rounded-2xl border border-[var(--brand-a3)]/40 bg-gradient-to-r from-[rgba(91,75,239,0.22)] to-[rgba(169,155,255,0.12)] p-3.5 text-left transition-all hover:border-[var(--brand-a4)]"
            >
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--brand-a4)] text-[var(--brand-ink)]">
                <MailPlus className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-bold text-white">
                  Hòm thư góp ý
                </div>
                <div className="text-[11px] text-[var(--brand-mu)]">
                  Gửi ẩn danh, không cần đăng nhập
                </div>
              </div>
            </button>

            <NavbarAuthSlot
              mobile
              onNavigate={() => setSideNavOpen(false)}
            />
          </div>

          {/* Drawer Footer */}
          <div className="mt-3 border-t border-[var(--brand-line)] pt-3">
            <a
              href="https://instagram.com/_za.khens"
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[40px] items-center justify-center gap-2 rounded-2xl border border-[var(--brand-line)] bg-white/[0.04] px-3 text-xs font-semibold text-[var(--brand-a4)] transition-colors hover:border-[var(--brand-a4)] hover:text-white"
            >
              <Instagram className="h-4 w-4" />
              <span>Instagram @_za.khens</span>
            </a>
          </div>
        </aside>
      </div>

      {/* FEEDBACK MAILBOX MODAL */}
      <FeedbackModal
        open={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
      />
    </>
  );
}
