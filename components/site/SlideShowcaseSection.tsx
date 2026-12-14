"use client";

import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  Layers,
  MoveHorizontal,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ScrollReveal } from "./Effects";

interface TierShowcase {
  id: string;
  label: string;
  priceTag: string;
  badge: string;
  summary: string;
  highlights: string[];
  accent: string;
  slideTitle: string;
  slideSubtitle: string;
  kpis: Array<{ label: string; value: string }>;
}

const TIER_SHOWCASES: TierShowcase[] = [
  {
    id: "sinh-vien",
    label: "Gói Sinh viên",
    priceTag: "30.000đ",
    badge: "Gọn gàng • Đúng hẹn",
    summary:
      "Bạn gửi nội dung sẵn, nhóm sắp xếp lại bố cục đồng bộ, chọn bảng màu hài hòa, căn lề chuẩn và dễ đọc từ xa.",
    highlights: [
      "Đồng bộ font chữ, màu sắc & khoảng trắng toàn bài",
      "Chuyển đoạn văn dài thành bullet ngắn gọn, trực quan",
      "Bàn giao file PowerPoint (.pptx) dễ tự chỉnh sửa",
    ],
    accent: "from-[#5B4BEF] to-[#7C6CFF]",
    slideTitle: "Ứng dụng AI trong phân loại rác thải thông minh",
    slideSubtitle: "Tổng quan giải pháp & mô hình thử nghiệm tại trường học",
    kpis: [
      { label: "Độ chính xác", value: "94.2%" },
      { label: "Thời gian xử lý", value: "0.3s" },
      { label: "Chi phí mô hình", value: "Tiết kiệm 40%" },
    ],
  },
  {
    id: "pho-sang",
    label: "Gói Phở sáng",
    priceTag: "50.000đ",
    badge: "Trọn gói nội dung + thiết kế",
    summary:
      "Bạn chỉ cần gửi đề tài. Nhóm nghiên cứu cấu trúc bài thuyết trình, chắt lọc số liệu và thiết kế kèm sơ đồ/biểu đồ minh họa.",
    highlights: [
      "Tự xây dựng dàn ý logic (Mở đầu → Phân tích → Kết luận)",
      "Biểu đồ, timeline & icon minh họa đồng bộ theo chủ đề",
      "Tiết kiệm toàn bộ thời gian làm bài cho bạn",
    ],
    accent: "from-[#7C6CFF] to-[#A99BFF]",
    slideTitle: "Chiến lược tăng trưởng Thương mại điện tử 2026",
    slideSubtitle: "Phân tích hành vi Gen Z & lộ trình chuyển đổi 3 giai đoạn",
    kpis: [
      { label: "Tăng trưởng GMV", value: "+68%" },
      { label: "Tỷ lệ giữ chân", value: "3.4x" },
      { label: "ROI chiến dịch", value: "420%" },
    ],
  },
  {
    id: "rmit",
    label: "Gói Sinh viên RMIT",
    priceTag: "100.000đ",
    badge: "Đẳng cấp • Chuẩn cuộc thi",
    summary:
      "Thiết kế phong cách agency / pitch deck quốc tế với bố cục Bento hiện đại, data visualization sắc nét và hiệu ứng chuyển cảnh mượt mà.",
    highlights: [
      "Bố cục chuẩn Pitch Deck / Hội nghị học thuật quốc tế",
      "Hiệu ứng Morph & animation tinh tế, không rối mắt",
      "Tối ưu điểm thuyết trình trước ban giám khảo & giảng viên",
    ],
    accent: "from-[#C9C1FF] to-[#7C6CFF]",
    slideTitle: "Autonomous Mecanum Robotics — System Architecture",
    slideSubtitle: "Real-time Vision Pipeline, PID Control & Field Telemetry",
    kpis: [
      { label: "Latency", value: "18 ms" },
      { label: "Path Accuracy", value: "99.1%" },
      { label: "Competition Rank", value: "Top 1%" },
    ],
  },
];

export function SlideShowcaseSection() {
  const [sliderPos, setSliderPos] = useState(52);
  const [activeTierId, setActiveTierId] = useState<string>(TIER_SHOWCASES[1].id);

  const activeTier =
    TIER_SHOWCASES.find((t) => t.id === activeTierId) ?? TIER_SHOWCASES[0];

  return (
    <section id="mau-slide" className="relative py-20 sm:py-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(760px circle at 50% 25%, rgba(124,108,255,0.18), transparent 65%)",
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
                <Eye className="h-3.5 w-3.5" />
                Minh họa trực quan
              </span>
              <h2 className="mt-3 font-display text-3xl font-extrabold text-[var(--brand-tx)] sm:text-5xl">
                Trước &amp; Sau khi thiết kế
              </h2>
            </div>
            <p className="max-w-md text-sm text-[var(--brand-mu)] sm:text-base">
              Kéo thanh trượt bên dưới để thấy sự khác biệt giữa slide chữ dày
              mặc định và bản thiết kế lại từ 3D&amp;Slide Studio.
            </p>
          </div>
        </ScrollReveal>

        {/* INTERACTIVE BEFORE / AFTER SLIDER */}
        <ScrollReveal delayMs={80}>
          <div className="glass-surface mt-10 rounded-[28px] p-4 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--brand-mu)]">
                <MoveHorizontal className="h-4 w-4 text-[var(--brand-a4)]" />
                <span>Kéo thanh trượt hoặc bấm nhanh:</span>
              </div>
              <div className="flex items-center gap-1.5">
                {[
                  { label: "Trước", value: 92 },
                  { label: "50 / 50", value: 50 },
                  { label: "Sau khi sửa", value: 8 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setSliderPos(preset.value)}
                    className="rounded-full border border-[var(--brand-line)] bg-white/[0.05] px-3 py-1 text-xs font-semibold text-[var(--brand-tx)] transition-colors hover:border-[var(--brand-a4)] hover:text-[var(--brand-a4)]"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative aspect-[16/10] w-full select-none overflow-hidden rounded-2xl border border-[var(--brand-line)] bg-[#09081F] sm:aspect-[16/9]">
              {/* AFTER LAYER (Full width underneath) */}
              <div className="absolute inset-0 flex flex-col justify-between bg-gradient-to-br from-[#0E0C2E] via-[#151243] to-[#0B0A22] p-5 sm:p-9">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-a4)]/40 bg-[rgba(169,155,255,0.16)] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--brand-a4)] sm:text-xs">
                    <Sparkles className="h-3 w-3" />
                    Sau — 3D&amp;Slide Studio
                  </span>
                  <span className="hidden text-xs font-semibold text-[var(--brand-mu)] sm:inline">
                    04 / 12 • Executive Pitch
                  </span>
                </div>

                <div className="my-auto grid gap-4 sm:grid-cols-12 sm:items-center sm:gap-6">
                  <div className="sm:col-span-7">
                    <h3 className="font-display text-lg font-extrabold leading-tight text-white sm:text-3xl">
                      Tăng 3.2× hiệu quả thuyết trình nhờ kể chuyện bằng dữ liệu
                    </h3>
                    <p className="mt-2 hidden text-xs leading-relaxed text-[var(--brand-mu)] sm:block sm:text-sm">
                      Tách ý chính rõ ràng, phân cấp thị giác mạch lạc giúp
                      giảng viên và ban giám khảo nắm trọn thông điệp trong 5
                      giây.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {["Bố cục Bento", "Biểu đồ rõ nét", "Chuẩn 16:9"].map(
                        (tag) => (
                          <span
                            key={tag}
                            className="rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold text-white/90 sm:text-xs"
                          >
                            {tag}
                          </span>
                        ),
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 sm:col-span-5 sm:grid-cols-1 sm:gap-3">
                    {[
                      { k: "Điểm bố cục", v: "9.8/10", w: "w-[92%]" },
                      { k: "Tốc độ đọc", v: "+240%", w: "w-[84%]" },
                      { k: "Độ đồng bộ", v: "100%", w: "w-full" },
                    ].map((stat) => (
                      <div
                        key={stat.k}
                        className="rounded-xl border border-white/15 bg-white/[0.06] p-2.5 backdrop-blur-md sm:p-3.5"
                      >
                        <div className="flex items-baseline justify-between gap-1">
                          <span className="text-[10px] text-[var(--brand-mu)] sm:text-xs">
                            {stat.k}
                          </span>
                          <span className="font-display text-xs font-extrabold text-[var(--brand-a4)] sm:text-lg">
                            {stat.v}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className={cn(
                              "h-full rounded-full bg-gradient-to-r from-[var(--brand-a1)] to-[var(--brand-a4)]",
                              stat.w,
                            )}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-white/10 pt-2 text-[10px] text-[var(--brand-mu)] sm:text-xs">
                  <span>3D&amp;Slide Studio • Thiết kế đồng bộ</span>
                  <span className="flex items-center gap-1 text-emerald-300">
                    <TrendingUp className="h-3 w-3" /> Sẵn sàng thuyết trình
                  </span>
                </div>
              </div>

              {/* BEFORE LAYER (Clipped by sliderPos) */}
              <div
                className="absolute inset-0 bg-[#F4F4F4] p-5 text-zinc-900 sm:p-9"
                style={{
                  clipPath: `inset(0 ${100 - sliderPos}% 0 0)`,
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="rounded bg-red-600 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white sm:text-xs">
                    Trước — Slide thô mặc định
                  </span>
                </div>

                <div className="mt-3 border-b-2 border-blue-700 pb-1 font-serif text-base font-bold text-blue-900 underline sm:mt-5 sm:text-2xl">
                  BAO CAO TONG QUAN DU AN THUYET TRINH NHOM 4
                </div>

                <ul className="mt-3 list-disc space-y-1.5 pl-4 font-serif text-[10px] leading-snug text-zinc-800 sm:mt-4 sm:space-y-2.5 sm:text-sm">
                  <li>
                    Hiệu quả thuyết trình của sinh viên thường bị giảm mạnh khi
                    đưa quá nhiều đoạn văn bản dài trực tiếp từ file Word sang
                    PowerPoint mà không tách ý chính hay phân cấp chữ.
                  </li>
                  <li>
                    Màu sắc không đồng bộ, sử dụng phông chữ mặc định Times New
                    Roman cỡ nhỏ khiến người ngồi cuối lớp khó theo dõi nội
                    dung, bảng số liệu 9.8/10 và tăng trưởng 240% bị chìm trong
                    chữ.
                  </li>
                  <li>
                    Thiếu biểu đồ trực quan, không có điểm nhấn thị giác, dễ gây
                    buồn ngủ và mất điểm trình bày trước giảng viên hoặc hội
                    đồng chấm thi.
                  </li>
                  <li className="hidden sm:list-item">
                    Cần chỉnh sửa lại toàn bộ bố cục, khoảng trắng, màu sắc và
                    thêm biểu đồ để bài thuyết trình chuyên nghiệp hơn trước giờ
                    nộp bài.
                  </li>
                </ul>
              </div>

              {/* Divider handle */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-[var(--brand-a4)] shadow-[0_0_16px_var(--brand-a4)]"
                style={{ left: `${sliderPos}%` }}
              >
                <div className="absolute left-1/2 top-1/2 grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-[var(--brand-a1)] text-white shadow-xl">
                  <MoveHorizontal className="h-4 w-4" />
                </div>
              </div>

              {/* Accessible invisible range input covering full area */}
              <input
                type="range"
                min={5}
                max={95}
                value={sliderPos}
                aria-label="Kéo để so sánh slide trước và sau khi thiết kế"
                onChange={(e) => setSliderPos(Number(e.target.value))}
                className="absolute inset-0 z-20 h-full w-full cursor-ew-resize opacity-0"
              />
            </div>
          </div>
        </ScrollReveal>

        {/* 3-TIER PACKAGE VISUAL COMPARISON */}
        <ScrollReveal delayMs={140}>
          <div className="mt-10">
            <div className="flex flex-wrap items-center justify-center gap-2">
              {TIER_SHOWCASES.map((tier) => {
                const isActive = tier.id === activeTier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setActiveTierId(tier.id)}
                    className={cn(
                      "inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold transition-all",
                      isActive
                        ? "border-[var(--brand-a4)] bg-[var(--brand-a4)] text-[var(--brand-ink)] shadow-[0_10px_28px_-10px_var(--brand-glow)]"
                        : "border-[var(--brand-line)] bg-white/[0.04] text-[var(--brand-tx)] hover:border-[var(--brand-a3)] hover:bg-white/[0.08]",
                    )}
                  >
                    <Layers className="h-4 w-4" />
                    <span>{tier.label}</span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-xs",
                        isActive
                          ? "bg-black/15 text-[var(--brand-ink)]"
                          : "bg-white/10 text-[var(--brand-a4)]",
                      )}
                    >
                      {tier.priceTag}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="glass-surface mt-6 grid gap-6 rounded-[28px] p-5 sm:p-7 lg:grid-cols-12 lg:items-center">
              {/* Mockup preview for selected tier */}
              <div className="lg:col-span-7">
                <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-[#0F0D32] via-[#17134A] to-[#0A0922] p-5 shadow-2xl sm:p-7">
                  <div
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-gradient-to-br opacity-30 blur-2xl",
                      activeTier.accent,
                    )}
                  />
                  <span className="inline-flex rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold text-[var(--brand-a4)]">
                    Mẫu minh họa • {activeTier.label}
                  </span>
                  <h4 className="mt-4 font-display text-xl font-extrabold leading-snug text-white sm:text-2xl">
                    {activeTier.slideTitle}
                  </h4>
                  <p className="mt-1.5 text-xs text-[var(--brand-mu)] sm:text-sm">
                    {activeTier.slideSubtitle}
                  </p>

                  <div className="mt-5 grid grid-cols-3 gap-2.5 sm:gap-3">
                    {activeTier.kpis.map((kpi) => (
                      <div
                        key={kpi.label}
                        className="rounded-xl border border-white/10 bg-white/[0.06] p-3"
                      >
                        <div className="font-display text-base font-extrabold text-[var(--brand-a4)] sm:text-xl">
                          {kpi.value}
                        </div>
                        <div className="mt-0.5 text-[10px] text-[var(--brand-mu)] sm:text-xs">
                          {kpi.label}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Description & highlights */}
              <div className="space-y-4 lg:col-span-5">
                <div>
                  <span className="inline-flex rounded-full border border-[var(--brand-line)] bg-[rgba(169,155,255,0.12)] px-3 py-1 text-xs font-bold text-[var(--brand-a4)]">
                    {activeTier.badge}
                  </span>
                  <h3 className="mt-2.5 font-display text-2xl font-extrabold text-white">
                    {activeTier.label} — {activeTier.priceTag}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--brand-mu)]">
                    {activeTier.summary}
                  </p>
                </div>

                <ul className="space-y-2">
                  {activeTier.highlights.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 text-sm text-[var(--brand-tx)]/90"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-a4)]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <a
                  href="#dich-vu"
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--brand-a4)] px-5 text-sm font-extrabold text-[var(--brand-ink)] transition-colors hover:bg-white sm:w-fit"
                >
                  <span>Chọn gói này ở bảng giá</span>
                  <ArrowRight className="h-4 w-4" />
                </a>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
