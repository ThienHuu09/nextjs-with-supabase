"use client";

import { useState } from "react";
import {
  ArrowRight,
  Clock,
  ExternalLink,
  FolderOpen,
  Layers,
} from "lucide-react";
import {
  SAMPLE_CATEGORIES,
  SAMPLE_PRODUCTS,
  type SampleCategoryId,
} from "@/lib/sample-products";
import { cn } from "@/lib/utils";
import { ScrollReveal, TiltCard } from "./Effects";

type FilterValue = "all" | SampleCategoryId;

export function SlideShowcaseSection() {
  const [activeCategory, setActiveCategory] = useState<FilterValue>("all");

  const filteredProducts =
    activeCategory === "all"
      ? SAMPLE_PRODUCTS
      : SAMPLE_PRODUCTS.filter((item) => item.category === activeCategory);

  const categoryMap = new Map(SAMPLE_CATEGORIES.map((c) => [c.id, c]));

  return (
    <section id="san-pham-mau" className="relative py-20 sm:py-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(760px circle at 50% 20%, rgba(124,108,255,0.18), transparent 65%)",
          WebkitMaskImage:
            "linear-gradient(transparent, #000 18%, #000 82%, transparent)",
          maskImage:
            "linear-gradient(transparent, #000 18%, #000 82%, transparent)",
        }}
      />

      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <ScrollReveal>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-line)] bg-white/[0.05] px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[var(--brand-a4)]">
                <FolderOpen className="h-3.5 w-3.5" />
                Thư viện tham khảo
              </span>
              <h2 className="mt-3 font-display text-3xl font-extrabold text-[var(--brand-tx)] sm:text-5xl">
                Các sản phẩm mẫu
              </h2>
            </div>
            <p className="max-w-md text-sm text-[var(--brand-mu)] sm:text-base">
              Mỗi gói có nhiều mẫu thực tế khác nhau để bạn xem trước phong cách
              và chọn đúng gói phù hợp nhu cầu.
            </p>
          </div>
        </ScrollReveal>

        {/* Category Filter Tabs */}
        <ScrollReveal delayMs={60}>
          <div className="mt-8 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveCategory("all")}
              className={cn(
                "inline-flex min-h-[42px] items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition-all sm:text-sm",
                activeCategory === "all"
                  ? "border-[var(--brand-a4)] bg-[var(--brand-a4)] text-[var(--brand-ink)] shadow-[0_10px_24px_-10px_var(--brand-glow)]"
                  : "border-[var(--brand-line)] bg-white/[0.04] text-[var(--brand-tx)] hover:border-[var(--brand-a3)] hover:bg-white/[0.08]",
              )}
            >
              <span>Tất cả ({SAMPLE_PRODUCTS.length})</span>
            </button>

            {SAMPLE_CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.id;
              const count = SAMPLE_PRODUCTS.filter(
                (p) => p.category === cat.id,
              ).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={cn(
                    "inline-flex min-h-[42px] items-center gap-2 rounded-full border px-4 py-2 text-xs font-bold transition-all sm:text-sm",
                    isActive
                      ? "border-[var(--brand-a4)] bg-[var(--brand-a4)] text-[var(--brand-ink)] shadow-[0_10px_24px_-10px_var(--brand-glow)]"
                      : "border-[var(--brand-line)] bg-white/[0.04] text-[var(--brand-tx)] hover:border-[var(--brand-a3)] hover:bg-white/[0.08]",
                  )}
                >
                  <Layers className="h-3.5 w-3.5" />
                  <span>{cat.label}</span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px]",
                      isActive
                        ? "bg-black/15 text-[var(--brand-ink)]"
                        : "bg-white/10 text-[var(--brand-a4)]",
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </ScrollReveal>

        {/* Sample Product Cards Grid */}
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProducts.map((sample, idx) => {
            const cat = categoryMap.get(sample.category);
            return (
              <ScrollReveal
                key={sample.id}
                delayMs={Math.min(idx * 50, 250)}
                className="flex"
              >
                <TiltCard className="glass-surface flex w-full flex-col justify-between p-5 hover:border-[var(--brand-a4)]/55 hover:shadow-[0_20px_48px_-26px_var(--brand-glow)] sm:p-6">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-full border border-[var(--brand-line)] bg-[rgba(169,155,255,0.14)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--brand-a4)]">
                        {cat?.label}
                      </span>
                      <span className="text-xs font-semibold text-[var(--brand-mu)]">
                        {sample.topic}
                      </span>
                    </div>

                    <h3 className="mt-3 font-display text-lg font-extrabold leading-snug text-white sm:text-xl">
                      {sample.title}
                    </h3>

                    <p className="mt-2 text-sm leading-relaxed text-[var(--brand-mu)]">
                      {sample.description}
                    </p>

                    <div className="mt-3 text-xs font-medium text-[var(--brand-a4)]/90">
                      {sample.format}
                    </div>
                  </div>

                  <div className="mt-5 flex flex-col gap-2 border-t border-[var(--brand-line)] pt-4">
                    {sample.sampleUrl ? (
                      <a
                        href={sample.sampleUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[var(--brand-a1)] to-[var(--brand-a2)] px-4 text-sm font-bold text-white shadow-[0_8px_24px_-8px_var(--brand-glow)] transition-all hover:brightness-110"
                      >
                        <span>Xem sản phẩm mẫu</span>
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    ) : (
                      <div className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--brand-line)] bg-white/[0.03] px-4 text-xs font-semibold text-[var(--brand-mu)]">
                        <Clock className="h-3.5 w-3.5 text-[var(--brand-a4)]" />
                        <span>Đang cập nhật link mẫu</span>
                      </div>
                    )}

                    <a
                      href="#dich-vu"
                      className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl text-xs font-semibold text-[var(--brand-a4)] transition-colors hover:bg-white/[0.05] hover:text-white"
                    >
                      <span>Xem giá {cat?.label}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </TiltCard>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
