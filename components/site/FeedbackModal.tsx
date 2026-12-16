"use client";

import { useEffect } from "react";
import { MailPlus, X } from "lucide-react";
import { AnonymousFeedbackForm } from "./AnonymousFeedbackForm";

export function FeedbackModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-modal-title"
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
    >
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-[#040312]/75 backdrop-blur-md transition-opacity"
      />

      {/* Modal card */}
      <div className="glass-surface relative z-10 w-full max-w-lg overflow-hidden rounded-3xl border border-[var(--brand-a3)]/35 bg-[#0B0A24]/95 p-6 shadow-[0_28px_80px_-20px_rgba(91,75,239,0.65)] sm:p-7">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-[var(--brand-a1)]/25 blur-3xl"
        />

        <div className="relative flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[var(--brand-a1)] to-[var(--brand-a3)] text-white shadow-[0_0_24px_var(--brand-glow)]">
              <MailPlus className="h-5 w-5" />
            </span>
            <div>
              <h2
                id="feedback-modal-title"
                className="font-display text-xl font-extrabold text-white"
              >
                Hòm thư góp ý ẩn danh
              </h2>
              <p className="text-xs text-[var(--brand-mu)]">
                Mọi góp ý đều giúp 3D&amp;Slide Studio hoàn thiện hơn
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hòm thư góp ý"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--brand-line)] bg-white/5 text-[var(--brand-mu)] transition-colors hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative mt-5">
          <AnonymousFeedbackForm idPrefix="modal" compact />
        </div>
      </div>
    </div>
  );
}
