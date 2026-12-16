"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpRight,
  Box,
  ExternalLink,
  Heart,
  Loader2,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { formatVnd } from "@/lib/format";
import { computePrint3dUnitPriceVnd } from "@/lib/print-3d";
import {
  CATALOG_3D_MODELS,
  getMakerWorldSearchUrl,
  getThingiverseSearchUrl,
  MODEL_3D_CATEGORIES,
  MODEL_3D_SOURCES,
  type Catalog3dModel,
  type Model3dCategory,
  type Model3dSource,
} from "@/lib/print-3d-catalog";
import { cn } from "@/lib/utils";

type SortOption = "relevant" | "popular" | "price_asc" | "price_desc";

function normalizeVi(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function formatCompactCount(n: number): string {
  if (n >= 1000) {
    const k = n / 1000;
    return k >= 10 ? `${Math.round(k)}k` : `${k.toFixed(1)}k`;
  }
  return String(n);
}

function getSourceMeta(source: Model3dSource): {
  label: string;
  badgeClass: string;
} {
  if (source === "thingiverse") {
    return {
      label: "Thingiverse",
      badgeClass: "bg-[#1B74E4] text-white shadow-sm",
    };
  }
  if (source === "makerworld") {
    return {
      label: "MakerWorld",
      badgeClass: "bg-[#00A859] text-white shadow-sm",
    };
  }
  return {
    label: "3D&Slide Studio",
    badgeClass: "bg-[#6D5DF6] text-white shadow-sm",
  };
}

export function Print3dModelLibrary({
  onSelectModelForPrint,
}: {
  onSelectModelForPrint: (model: Catalog3dModel) => void;
}) {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<"all" | Model3dSource>(
    "all",
  );
  const [categoryFilter, setCategoryFilter] = useState<"all" | Model3dCategory>(
    "all",
  );
  const [sortBy, setSortBy] = useState<SortOption>("relevant");
  const [models, setModels] = useState<Catalog3dModel[]>(CATALOG_3D_MODELS);
  const [loadingLive, setLoadingLive] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [query]);

  // Fetch Admin-uploaded models + optional live Thingiverse API results
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoadingLive(true);
      try {
        const params = new URLSearchParams();
        if (debouncedQuery) params.set("q", debouncedQuery);
        params.set("source", sourceFilter);
        params.set("sort", sortBy);
        const res = await fetch(`/api/models-3d?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as { models?: Catalog3dModel[] };
        if (!cancelled && Array.isArray(json.models) && json.models.length > 0) {
          setModels(json.models);
        }
      } catch {
        // Keep fallback catalog silently
      } finally {
        if (!cancelled) setLoadingLive(false);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, sourceFilter, sortBy]);

  const filteredModels = useMemo(() => {
    const qNorm = normalizeVi(query.trim());

    const list = models.filter((m) => {
      if (sourceFilter !== "all" && m.source !== sourceFilter) return false;
      if (categoryFilter !== "all" && m.category !== categoryFilter) {
        return false;
      }
      if (!qNorm) return true;
      const haystack = normalizeVi(
        `${m.title} ${m.englishQuery} ${m.description} ${m.authorName} ${m.category}`,
      );
      return haystack.includes(qNorm);
    });

    return [...list].sort((a, b) => {
      if (sortBy === "popular") return (b.likesCount || b.popularity) - (a.likesCount || a.popularity);
      if (sortBy === "price_asc") {
        const pa = computePrint3dUnitPriceVnd(
          a.recommendedMaterial,
          a.estimatedWeightGrams,
        );
        const pb = computePrint3dUnitPriceVnd(
          b.recommendedMaterial,
          b.estimatedWeightGrams,
        );
        return pa - pb;
      }
      if (sortBy === "price_desc") {
        const pa = computePrint3dUnitPriceVnd(
          a.recommendedMaterial,
          a.estimatedWeightGrams,
        );
        const pb = computePrint3dUnitPriceVnd(
          b.recommendedMaterial,
          b.estimatedWeightGrams,
        );
        return pb - pa;
      }
      if (qNorm) {
        const aTitle = normalizeVi(a.title).includes(qNorm) ? 1 : 0;
        const bTitle = normalizeVi(b.title).includes(qNorm) ? 1 : 0;
        if (aTitle !== bTitle) return bTitle - aTitle;
      }
      return b.popularity - a.popularity;
    });
  }, [models, query, sourceFilter, categoryFilter, sortBy]);

  const trimmedQuery = query.trim();

  return (
    <section id="kho-mau-3d" className="mt-14 space-y-5">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-[var(--brand-line)] bg-[radial-gradient(circle_at_80%_20%,rgba(124,108,255,0.34),transparent_48%),radial-gradient(circle_at_15%_85%,rgba(56,189,248,0.22),transparent_45%),#09081E] p-6 sm:p-9">
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white/90">
            THINGIVERSE · MAKERWORLD
          </span>
          <h2 className="mt-3 font-display text-3xl font-extrabold text-white sm:text-4xl">
            Mô hình 3D
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--brand-mu)] sm:text-base">
            Hàng nghìn mẫu từ <strong className="text-white">Thingiverse</strong>{" "}
            và <strong className="text-white">MakerWorld</strong>, xem ảnh mẫu
            ngay tại đây. Thấy mẫu ưng ý thì bấm{" "}
            <strong className="text-[var(--brand-a4)]">Đặt in luôn</strong> hoặc
            tải file gốc về kéo lên khung trên!
          </p>

          {/* Search Bar + Quick External Search */}
          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--brand-mu)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm mô hình... (ví dụ: rồng, giá đỡ điện thoại, lọ hoa)"
                className="h-12 w-full rounded-2xl border border-white/15 bg-white/[0.09] pl-11 pr-4 text-sm text-white placeholder:text-[var(--brand-mu)]/80 backdrop-blur-md focus:border-[var(--brand-a4)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-a4)]/40"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href={getMakerWorldSearchUrl(trimmedQuery || "trending 3d print")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center gap-1.5 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 text-xs font-extrabold text-emerald-200 transition-colors hover:bg-emerald-500/25"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                <span>MakerWorld</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href={getThingiverseSearchUrl(trimmedQuery || "popular")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center gap-1.5 rounded-2xl border border-sky-400/40 bg-sky-500/15 px-4 text-xs font-extrabold text-sky-200 transition-colors hover:bg-sky-500/25"
              >
                <span className="h-2 w-2 rounded-full bg-sky-400" />
                <span>Thingiverse</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="glass-surface space-y-3.5 rounded-3xl p-4 sm:p-5">
        {/* Row 1: Sources */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--brand-line)] pb-3.5">
          {MODEL_3D_SOURCES.map((src) => {
            const active = sourceFilter === src.id;
            return (
              <button
                key={src.id}
                type="button"
                onClick={() => setSourceFilter(src.id)}
                className={cn(
                  "inline-flex min-h-[36px] items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-all",
                  active
                    ? "border-[var(--brand-a4)] bg-[var(--brand-a4)] text-[var(--brand-ink)]"
                    : "border-[var(--brand-line)] bg-white/[0.04] text-[var(--brand-mu)] hover:bg-white/[0.08] hover:text-white",
                )}
              >
                {src.dotColor && (
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: active ? "#07061A" : src.dotColor,
                    }}
                  />
                )}
                <span>{src.label}</span>
              </button>
            );
          })}
        </div>

        {/* Row 2: Categories */}
        <div className="flex flex-wrap items-center gap-1.5">
          {MODEL_3D_CATEGORIES.map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.id)}
                className={cn(
                  "min-h-[34px] rounded-xl border px-3 py-1 text-xs font-semibold transition-all",
                  active
                    ? "border-[var(--brand-a4)] bg-[var(--brand-a4)] font-bold text-[var(--brand-ink)]"
                    : "border-[var(--brand-line)] bg-white/[0.03] text-[var(--brand-mu)] hover:bg-white/[0.07] hover:text-white",
                )}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Row 3: Sort & Count */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[var(--brand-mu)]">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Sắp xếp</span>
            </span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sắp xếp mô hình 3D"
              className="h-9 rounded-xl border border-[var(--brand-line)] bg-[#0E0D2B] px-3 text-xs font-bold text-white focus:border-[var(--brand-a4)] focus:outline-none"
            >
              <option value="relevant">Liên quan nhất</option>
              <option value="popular">Phổ biến nhất</option>
              <option value="price_asc">Giá in ước tính: Thấp → Cao</option>
              <option value="price_desc">Giá in ước tính: Cao → Thấp</option>
            </select>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[var(--brand-mu)]">
            {loadingLive && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>
              Hiển thị <strong className="text-white">{filteredModels.length}</strong>{" "}
              mẫu trưng bày
            </span>
          </span>
        </div>
      </div>

      {/* Real-Photo 5-Column Showcase Grid (matching screenshot layout) */}
      {filteredModels.length === 0 ? (
        <div className="glass-surface rounded-3xl p-8 text-center">
          <p className="text-sm font-semibold text-white">
            Chưa có mẫu trưng bày khớp với &ldquo;{query}&rdquo;.
          </p>
          <p className="mt-1 text-xs text-[var(--brand-mu)]">
            Tìm trực tiếp trên hàng nghìn mẫu miễn phí của MakerWorld hoặc
            Thingiverse rồi tải file STL về đặt in ngay:
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2.5">
            <a
              href={getMakerWorldSearchUrl(trimmedQuery)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-emerald-400 px-4 text-xs font-extrabold text-[#070A1A] hover:bg-emerald-300"
            >
              <span>Tìm &ldquo;{trimmedQuery}&rdquo; trên MakerWorld</span>
              <ArrowUpRight className="h-4 w-4" />
            </a>
            <a
              href={getThingiverseSearchUrl(trimmedQuery)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-sky-400 px-4 text-xs font-extrabold text-[#070A1A] hover:bg-sky-300"
            >
              <span>Tìm &ldquo;{trimmedQuery}&rdquo; trên Thingiverse</span>
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filteredModels.map((item) => {
            const srcMeta = getSourceMeta(item.source);
            const estPrice = computePrint3dUnitPriceVnd(
              item.recommendedMaterial,
              item.estimatedWeightGrams,
            );
            const isExternal = item.externalUrl.startsWith("http");

            return (
              <article
                key={item.id}
                className="glass-surface group flex flex-col overflow-hidden rounded-2xl transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--brand-a4)]/60"
              >
                {/* 4:3 Real Photo Thumbnail */}
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#121030]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />

                  {/* Top-left Source Pill (matches Thingiverse blue / MakerWorld green) */}
                  <span
                    className={cn(
                      "absolute left-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wide",
                      srcMeta.badgeClass,
                    )}
                  >
                    {srcMeta.label}
                  </span>

                  {/* Bottom-right Estimated Print Price */}
                  <span className="absolute bottom-2 right-2 rounded-lg bg-black/70 px-2 py-0.5 text-[10px] font-extrabold text-[var(--brand-a4)] backdrop-blur-sm">
                    {formatVnd(estPrice)}
                  </span>
                </div>

                {/* Title + Author/Stats Row */}
                <div className="flex flex-1 flex-col justify-between p-3">
                  <h3 className="line-clamp-2 text-xs font-extrabold leading-snug text-white sm:text-[13px]">
                    {item.title}
                  </h3>

                  <div className="mt-2.5 flex items-center justify-between gap-1.5 text-[11px] text-[var(--brand-mu)]">
                    <span className="truncate">{item.authorName}</span>
                    <div className="flex shrink-0 items-center gap-2 font-semibold">
                      <span className="inline-flex items-center gap-0.5">
                        <Heart className="h-3 w-3 text-rose-400/90" />
                        {formatCompactCount(item.likesCount)}
                      </span>
                      {item.downloadsCount > 0 && (
                        <span className="inline-flex items-center gap-0.5">
                          <ArrowDownToLine className="h-3 w-3 text-sky-300/90" />
                          {formatCompactCount(item.downloadsCount)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="mt-2.5 flex items-center gap-1.5 border-t border-white/10 pt-2.5">
                    <button
                      type="button"
                      onClick={() => onSelectModelForPrint(item)}
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-xl bg-[var(--brand-a4)] px-2 text-[11px] font-extrabold text-[var(--brand-ink)] transition-colors hover:bg-white"
                    >
                      <Box className="h-3 w-3" />
                      <span>Đặt in</span>
                    </button>
                    {isExternal && (
                      <a
                        href={item.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Xem trên ${srcMeta.label}`}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--brand-line)] bg-white/[0.05] text-white/85 transition-colors hover:bg-white/15"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
