"use client";

import { useState } from "react";
import {
  ArrowRight,
  ChevronDown,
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
  const hasAnyLiveLink = SAMPLE_PRODUCTS.some((p) => Boolean(p.sampleUrl));
  const [expanded, setExpanded] = useState(hasAnyLiveLink);
  const [activeCategory, setActiveCategory] = useState<FilterValue>("all");

  const filteredProducts =
    activeCategory === "all"
      ? SAMPLE_PRODUCTS
      : SAMPLE_PRODUCTS.filter((item) => item.category === activeCategory);

  const categoryMap = new Map(SAMPLE_CATEGORIES.map((c) => [c.id, c]));

  return (
    <section id="san-pham-mau" className="relative py-12 sm:py-16">
      <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
        <ScrollReveal>
          <div className="glass-surface rounded-3xl p-5 sm:p-7">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-line)] bg-white/[0.05] px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[var(--brand-a4)]">
                  <FolderOpen className="h-3.5 w-3.5" />
                  Thư viện tham khảo
                </span>
                <h2 className="mt-2 font-display text-2xl font-extrabold text-[var(--brand-tx)] sm:text-3xl">
                  Các sản phẩm mẫu theo từng gói
                </h2>
                <p className="mt-1 text-xs text-[var(--brand-mu)] sm:text-sm">
                  Canva cơ bản (Sinh viên) • Trọn gói (Phở sáng) • Slide HTML
                  (RMIT) • Poster • Onshape 3D.
                </p>
              </div>

              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setExpanded((prev) => !prev)}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-2xl border border-[var(--brand-line)] bg-[rgba(169,155,255,0.12)] px-4 py-2.5 text-sm font-bold text-[var(--brand-a4)] transition-colors hover:border-[var(--brand-a4)] hover:bg-[var(--brand-a4)] hover:text-[var(--brand-ink)]"
              >
                <span>
                  {expanded
                    ? "Thu gọn danh mục mẫu"
                    : `Xem ${SAMPLE_PRODUCTS.length} sản phẩm mẫu`}
                </span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 transition-transform duration-300",
                    expanded && "rotate-180",
                  )}
                />
              </button>
            </div>

            {expanded && (
              <div className="mt-6 border-t border-[var(--brand-line)] pt-6">
                {/* Category Filter Tabs */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveCategory("all")}
                    className={cn(
                      "inline-flex min-h-[40px] items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all",
                      activeCategory === "all"
                        ? "border-[var(--brand-a4)] bg-[var(--brand-a4)] text-[var(--brand-ink)]"
                        : "border-[var(--brand-line)] bg-white/[0.04] text-[var(--brand-tx)] hover:border-[var(--brand-a3)]",
                    )}
                  >
                    <span>Tất cả ({SAMPLE_PRODUCTS.length})</span>
                  </button>

                  {SAMPLE_CATEGORIES.map((cat) => {
                    const isActive = activeCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActiveCategory(cat.id)}
                        className={cn(
                          "inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-all",
                          isActive
                            ? "border-[var(--brand-a4)] bg-[var(--brand-a4)] text-[var(--brand-ink)]"
                            : "border-[var(--brand-line)] bg-white/[0.04] text-[var(--brand-tx)] hover:border-[var(--brand-a3)]",
                        )}
                      >
                        <Layers className="h-3.5 w-3.5" />
                        <span>{cat.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Sample Product Cards Grid */}
                <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredProducts.map((sample) => {
                    const cat = categoryMap.get(sample.category);
                    return (
                      <TiltCard
                        key={sample.id}
                        className="flex flex-col justify-between rounded-2xl border border-[var(--brand-line)] bg-white/[0.03] p-5 hover:border-[var(--brand-a4)]/55"
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="inline-flex items-center rounded-full border border-[var(--brand-line)] bg-[rgba(169,155,255,0.14)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--brand-a4)]">
                              {cat?.label}
                            </span>
                            <span className="text-xs font-semibold text-[var(--brand-mu)]">
                              {sample.topic}
                            </span>
                          </div>

                          <h3 className="mt-3 font-display text-lg font-extrabold leading-snug text-white">
                            {sample.title}
                          </h3>

                          <p className="mt-1.5 text-xs leading-relaxed text-[var(--brand-mu)] sm:text-sm">
                            {sample.description}
                          </p>

                          <div className="mt-2.5 text-xs font-medium text-[var(--brand-a4)]/90">
                            {sample.format}
                          </div>
                        </div>

                        <div className="mt-4 flex flex-col gap-1.5 border-t border-[var(--brand-line)] pt-3.5">
                          {sample.sampleUrl ? (
                            <a
                              href={sample.sampleUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[var(--brand-a1)] to-[var(--brand-a2)] px-4 text-xs font-bold text-white hover:brightness-110"
                            >
                              <span>Xem sản phẩm mẫu</span>
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          ) : (
                            <div className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--brand-line)] bg-white/[0.02] px-3 text-xs font-semibold text-[var(--brand-mu)]">
                              <Clock className="h-3.5 w-3.5 text-[var(--brand-a4)]" />
                              <span>Đang cập nhật link mẫu</span>
                            </div>
                          )}

                          <a
                            href="#dich-vu"
                            className="inline-flex min-h-[34px] w-full items-center justify-center gap-1 rounded-xl text-xs font-semibold text-[var(--brand-a4)] hover:bg-white/[0.05] hover:text-white"
                          >
                            <span>Xem giá {cat?.label}</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      </TiltCard>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
