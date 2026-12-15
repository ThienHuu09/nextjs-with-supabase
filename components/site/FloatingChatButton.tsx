"use client";

import { useState } from "react";
import { ExternalLink, Instagram, MessageCircle, X } from "lucide-react";
import { useDeviceType } from "@/lib/hooks/useDeviceType";
import { cn } from "@/lib/utils";
import { useCart } from "./CartProvider";

const CONTACT_CHANNELS = [
  {
    name: "Nhắn Zalo tư vấn nhanh",
    sub: "0862 345 510 • Phản hồi nhanh",
    href: "https://zalo.me/0862345510",
    accent: "bg-sky-500/20 text-sky-300 border-sky-400/35",
    icon: MessageCircle,
  },
  {
    name: "Nhắn Instagram",
    sub: "@_za.khens • Xem thêm mẫu",
    href: "https://instagram.com/_za.khens",
    accent: "bg-pink-500/20 text-pink-300 border-pink-400/35",
    icon: Instagram,
  },
];

export function FloatingChatButton() {
  const [open, setOpen] = useState(false);
  const { isMobile } = useDeviceType();
  const { isOpen: cartOpen, itemCount, activePayment } = useCart();

  // Hide while CartDrawer is open so it never overlaps modal controls
  if (cartOpen) return null;

  const hasMobileStickyCart =
    isMobile && (itemCount > 0 || Boolean(activePayment));

  return (
    <div
      className={cn(
        "fixed right-4 z-30 flex flex-col items-end gap-2.5 transition-[bottom] duration-200 sm:right-6",
        hasMobileStickyCart ? "bottom-24" : "bottom-5",
      )}
    >
      {open && (
        <div
          role="dialog"
          aria-label="Kênh nhắn tin tư vấn nhanh"
          className="w-72 rounded-3xl border border-[var(--brand-line)] bg-[#0B0A24]/95 p-4 shadow-[0_20px_50px_-12px_rgba(7,6,26,0.95)] backdrop-blur-xl"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <div className="font-display text-sm font-extrabold text-white">
                Cần tư vấn nhanh?
              </div>
              <p className="text-[11px] text-[var(--brand-mu)]">
                Chọn kênh nhắn trực tiếp cho nhóm
              </p>
            </div>
            <button
              type="button"
              aria-label="Đóng khung chat"
              onClick={() => setOpen(false)}
              className="grid h-7 w-7 place-items-center rounded-full bg-white/5 text-[var(--brand-mu)] hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-2">
            {CONTACT_CHANNELS.map((ch) => {
              const Icon = ch.icon;
              return (
                <a
                  key={ch.name}
                  href={ch.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setOpen(false)}
                  className="flex min-h-[48px] items-center justify-between gap-2.5 rounded-2xl border border-[var(--brand-line)] bg-white/[0.04] px-3 py-2.5 transition-colors hover:border-[var(--brand-a4)]/60 hover:bg-white/[0.09]"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        "grid h-9 w-9 shrink-0 place-items-center rounded-xl border",
                        ch.accent,
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="text-xs font-bold text-white">
                        {ch.name}
                      </div>
                      <div className="text-[11px] text-[var(--brand-mu)]">
                        {ch.sub}
                      </div>
                    </div>
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--brand-mu)]" />
                </a>
              );
            })}
          </div>
        </div>
      )}

      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? "Đóng tư vấn nhanh" : "Mở tư vấn nhanh Zalo / Instagram"}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-12 items-center gap-2 rounded-full border border-[var(--brand-a4)]/50 bg-gradient-to-r from-[var(--brand-a1)] to-[var(--brand-a2)] px-4 text-sm font-bold text-white shadow-[0_12px_32px_-8px_var(--brand-glow)] transition-transform hover:-translate-y-0.5 hover:brightness-110"
      >
        {open ? (
          <X className="h-5 w-5" />
        ) : (
          <MessageCircle className="h-5 w-5" />
        )}
        <span className="hidden sm:inline">
          {open ? "Đóng" : "Tư vấn nhanh"}
        </span>
      </button>
    </div>
  );
}
