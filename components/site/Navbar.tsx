"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Box,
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
  { id: "in-3d", href: "/in-3d", label: "In & Thiết kế 3D", icon: Box },
  { id: "gui-yeu-cau", href: "/#gui-yeu-cau", label: "Gửi yêu cầu", icon: Send },
];

export function Navbar() {
  const [currentPath, setCurrentPath] = useState("/");
  const [isHome, setIsHome] = useState(false);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [activeId, setActiveId] = useState("#gioi-thieu");
  const [sideNavOpen, setSideNavOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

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
    const pathname = window.location.pathname;
    const onHome = pathname === "/";
    setCurrentPath(pathname);
    setIsHome(onHome);
    const ids = NAV_ITEMS.filter((item) => item.href.startsWith("/#")).map(
      (item) => item.id,
    );

    let rafTick = 0;

    const updateScroll = () => {
      rafTick = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, doc.scrollTop / max)) : 0;
      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${ratio})`;
      }
      const nextScrolled = doc.scrollTop > 20;
      setScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));

      if (!onHome) return;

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
      setActiveId((prev) => (prev === current ? prev : current));
    };

    const onScroll = () => {
      if (rafTick) return;
      rafTick = window.requestAnimationFrame(updateScroll);
    };

    updateScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (rafTick) window.cancelAnimationFrame(rafTick);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <>
      {/* Scroll progress indicator (GPU-accelerated scaleX, zero React re-renders) */}
      <div
        ref={progressBarRef}
        aria-hidden="true"
        className="fixed left-0 top-0 z-50 h-[3px] w-full origin-left bg-gradient-to-r from-[var(--brand-a1)] via-[var(--brand-a3)] to-[var(--brand-a4)] will-change-transform"
        style={{ transform: "scaleX(0)" }}
      />

      {/* UNIFIED CLEAN TOP HOMEBAR (PC & Mobile — never overflows) */}
      <header className="fixed inset-x-0 top-3 z-40 flex justify-center px-3 sm:px-4">
        <div className="w-full max-w-5xl">
          <nav
            aria-label="Thanh điều hướng chính"
            className={cn(
              "flex items-center justify-between gap-2 rounded-full border border-[var(--brand-line)] px-2 py-1.5 backdrop-blur-xl transition-all duration-300 sm:px-3",
              scrolled
                ? "bg-[#0B0A24]/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_18px_46px_-16px_rgba(4,3,18,0.95)]"
                : "bg-[var(--brand-bar)] shadow-[inset_0_1px_0_rgba(255,255,255,0.09),0_12px_36px_-14px_rgba(7,6,26,0.85)]",
            )}
          >
            {/* Left: Menu trigger for Left Side Overlay + Brand */}
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
              <button
                type="button"
                aria-expanded={sideNavOpen}
                aria-controls="site-side-nav"
                aria-label="Mở menu điều hướng bên trái"
                onClick={() => setSideNavOpen(true)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[var(--brand-line)] bg-white/[0.06] px-2.5 text-xs font-bold text-[var(--brand-tx)] transition-colors hover:border-[var(--brand-a4)] hover:bg-white/12 sm:px-3.5"
              >
                <Menu className="h-5 w-5" />
                <span className="hidden sm:inline">Menu</span>
              </button>

              <Link
                href={isHome ? "#gioi-thieu" : "/"}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full px-1 font-display text-sm font-extrabold tracking-tight text-[var(--brand-tx)] transition-colors hover:text-[var(--brand-a4)] sm:px-1.5 sm:text-base"
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[var(--brand-a1)] to-[var(--brand-a3)] text-white shadow-[0_0_16px_var(--brand-glow)] sm:h-8 sm:w-8">
                  <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </span>
                <span className="whitespace-nowrap sm:hidden">3D&amp;Slide</span>
                <span className="hidden whitespace-nowrap sm:inline">
                  3D&amp;Slide Studio
                </span>
              </Link>
            </div>

            {/* Center: 3 concise PC shortcuts (lg+ only, never overflows) */}
            <div className="hidden items-center gap-1 lg:flex">
              {[
                { href: isHome ? "#dich-vu" : "/#dich-vu", label: "Dịch vụ & Giá", active: isHome && activeId === "#dich-vu" },
                { href: "/in-3d", label: "In & Thiết kế 3D", active: currentPath.startsWith("/in-3d") },
                { href: isHome ? "#gui-yeu-cau" : "/#gui-yeu-cau", label: "Gửi yêu cầu", active: isHome && activeId === "#gui-yeu-cau" },
              ].map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className={cn(
                    "inline-flex h-9 items-center rounded-full px-3.5 text-xs font-bold transition-colors",
                    link.active
                      ? "bg-[var(--brand-a4)] text-[var(--brand-ink)]"
                      : "text-[var(--brand-tx)]/85 hover:bg-white/10 hover:text-white",
                  )}
                >
                  {link.label}
                </Link>
              ))}
            </div>

            {/* Right: Feedback Mailbox + Cart (concise, zero overflow on every screen) */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setFeedbackOpen(true)}
                aria-label="Mở hòm thư góp ý ẩn danh"
                className="group inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--brand-a3)]/45 bg-gradient-to-r from-[rgba(91,75,239,0.26)] to-[rgba(169,155,255,0.14)] px-3 text-xs font-bold text-[var(--brand-a4)] shadow-[0_0_20px_-8px_var(--brand-glow)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--brand-a4)] hover:bg-[var(--brand-a4)] hover:text-[var(--brand-ink)] sm:px-4"
              >
                <MailPlus className="h-4 w-4 transition-transform duration-200 group-hover:scale-110" />
                <span className="whitespace-nowrap sm:hidden">Góp ý</span>
                <span className="hidden whitespace-nowrap sm:inline">
                  Hòm thư góp ý
                </span>
              </button>

              <NavbarAuthSlot compactCartOnly />
            </div>
          </nav>
        </div>
      </header>

      {/* LEFT SIDE NAVIGATION OVERLAY (PC & Mobile) */}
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
          id="site-side-nav"
          aria-label="Menu điều hướng bên trái"
          className={cn(
            "absolute inset-y-0 left-0 flex w-[min(84vw,330px)] flex-col border-r border-[var(--brand-line)] bg-[#090822]/96 p-4 shadow-[20px_0_60px_-15px_rgba(4,3,18,0.95)] backdrop-blur-2xl transition-transform duration-300 ease-out sm:p-5",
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
          <div className="mt-4 flex flex-1 flex-col overflow-y-auto pr-0.5">
            <div className="space-y-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isHashLink = item.href.startsWith("/#");
                const targetHref =
                  isHashLink && isHome ? `#${item.id}` : item.href;
                const isActive = isHashLink
                  ? isHome && activeId === `#${item.id}`
                  : currentPath === item.href ||
                    currentPath.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={targetHref}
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
