"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowDown, ArrowRight, Box, ShieldCheck, Sparkles } from "lucide-react";

export function HeroSection() {
  const spotRef = useRef<HTMLDivElement>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const spot = spotRef.current;
    if (!spot) return;
    const rect = e.currentTarget.getBoundingClientRect();
    spot.style.setProperty("--mx", `${e.clientX - rect.left}px`);
    spot.style.setProperty("--my", `${e.clientY - rect.top}px`);
  };

  return (
    <section
      id="gioi-thieu"
      onPointerMove={handlePointerMove}
      className="relative flex min-h-[78svh] items-center overflow-hidden pb-16 pt-24 sm:pb-20 sm:pt-32 lg:min-h-[92vh]"
    >
      {/* Soft aurora glow using pure radial gradients (zero heavy GPU blur filter) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden opacity-85"
      >
        <div
          className="aurora-blob absolute -left-[12%] -top-[16%] h-[58vw] w-[58vw] max-h-[680px] max-w-[680px] rounded-full will-change-transform"
          style={{
            background:
              "radial-gradient(circle, rgba(74,59,219,0.52) 0%, rgba(74,59,219,0) 70%)",
          }}
        />
        <div
          className="aurora-blob absolute -right-[8%] top-[2%] h-[46vw] w-[46vw] max-h-[560px] max-w-[560px] rounded-full will-change-transform"
          style={{
            animationDelay: "-6s",
            background:
              "radial-gradient(circle, rgba(140,123,255,0.36) 0%, rgba(140,123,255,0) 70%)",
          }}
        />
        <div
          className="aurora-blob absolute -bottom-[22%] left-[22%] h-[52vw] w-[52vw] max-h-[620px] max-w-[620px] rounded-full will-change-transform"
          style={{
            animationDelay: "-11s",
            background:
              "radial-gradient(circle, rgba(59,47,208,0.44) 0%, rgba(59,47,208,0) 70%)",
          }}
        />
      </div>

      {/* Cursor spotlight */}
      <div
        ref={spotRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(440px circle at var(--mx, 68%) var(--my, 32%), rgba(201,193,255,0.15), transparent 60%)",
        }}
      />

      {/* Perspective subtle grid */}
      <div
        aria-hidden="true"
        className="hero-grid-bg pointer-events-none absolute inset-0"
      />

      {/* Bottom fade into background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-b from-transparent to-[var(--brand-bg)]"
      />

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="grid items-center gap-12 lg:grid-cols-[1.25fr_0.75fr]">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--brand-line)] bg-[rgba(124,108,255,0.12)] px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-[var(--brand-a4)] backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-[var(--brand-a3)]" />
              <span>Slide · Poster · In &amp; Thiết kế 3D</span>
            </div>

            <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.06] tracking-tight text-[var(--brand-tx)] sm:text-6xl lg:text-[4.25rem]">
              Làm slide{" "}
              <span className="shimmer-text">gọn gàng, đẹp mắt,</span> giao đúng
              hẹn.
            </h1>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href="#gui-yeu-cau"
                className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[var(--brand-a4)] px-7 py-3 text-base font-bold text-[var(--brand-ink)] shadow-[0_14px_34px_-10px_var(--brand-a3)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_18px_40px_-8px_var(--brand-a3)]"
              >
                <span>Gửi yêu cầu</span>
                <ArrowRight className="h-4 w-4" />
              </a>

              <a
                href="#dich-vu"
                className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border border-[var(--brand-line)] bg-white/[0.06] px-6 py-3 text-base font-semibold text-[var(--brand-tx)] backdrop-blur-md transition-all duration-200 hover:-translate-y-1 hover:border-[var(--brand-a4)]/60 hover:bg-white/[0.1]"
              >
                <span>Xem bảng giá</span>
              </a>

              <Link
                href="/in-3d"
                className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border border-[var(--brand-a3)]/45 bg-[rgba(124,108,255,0.14)] px-5 py-3 text-base font-semibold text-[var(--brand-a4)] backdrop-blur-md transition-all duration-200 hover:-translate-y-1 hover:border-[var(--brand-a4)] hover:bg-[rgba(124,108,255,0.24)] hover:text-white"
              >
                <Box className="h-4 w-4" />
                <span>Đặt in 3D</span>
              </Link>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4 border-t border-[var(--brand-line)] pt-7 tabular-nums">
              <div>
                <div className="font-display text-3xl font-extrabold text-[var(--brand-a4)]">
                  30K
                </div>
                <div className="text-xs font-medium text-[var(--brand-mu)]">
                  Slide từ nội dung sẵn
                </div>
              </div>
              <div>
                <div className="font-display text-3xl font-extrabold text-[var(--brand-a4)]">
                  50K
                </div>
                <div className="text-xs font-medium text-[var(--brand-mu)]">
                  Trọn gói từ đề tài
                </div>
              </div>
              <div>
                <div className="font-display text-3xl font-extrabold text-[var(--brand-a4)]">
                  24h
                </div>
                <div className="text-xs font-medium text-[var(--brand-mu)]">
                  Bảo hành chỉnh sửa
                </div>
              </div>
            </div>
          </div>

          {/* Floating Glass Stats Stack */}
          <div className="hidden flex-col gap-5 lg:flex">
            <div className="glass-surface float-bob rounded-3xl p-6 shadow-[0_24px_50px_-24px_rgba(91,75,239,0.6)]">
              <div className="flex items-center justify-between">
                <span className="rounded-full border border-[var(--brand-line)] bg-white/10 px-3 py-1 text-xs font-semibold text-[var(--brand-a4)]">
                  Nhanh &amp; Chuẩn chỉnh
                </span>
                <span className="font-display text-sm font-bold text-[var(--brand-a3)]">
                  01
                </span>
              </div>
              <div className="mt-4 font-display text-4xl font-extrabold text-white">
                30.000đ
              </div>
              <p className="mt-1 text-sm text-[var(--brand-mu)]">
                Gói Sinh viên — bạn gửi nội dung, tụi mình lo thiết kế đồng bộ,
                dễ đọc.
              </p>
            </div>

            <div className="glass-surface float-bob-delayed ml-8 rounded-3xl p-6 shadow-[0_24px_50px_-24px_rgba(91,75,239,0.6)]">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-[var(--brand-a2)] to-[var(--brand-a1)] text-white">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <div className="font-display text-lg font-bold text-white">
                    Bảo hành 24 giờ
                  </div>
                  <div className="text-xs text-[var(--brand-mu)]">
                    Chỉnh sửa lại 1 lần miễn phí sau khi giao
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <a
        href="#thanh-vien"
        aria-label="Cuộn xuống phần thành viên"
        className="float-bob absolute bottom-6 left-1/2 z-10 grid h-11 w-11 -translate-x-1/2 place-items-center rounded-full border border-[var(--brand-line)] bg-white/[0.06] text-[var(--brand-tx)] backdrop-blur-md transition-colors hover:border-[var(--brand-a4)] hover:text-[var(--brand-a4)]"
      >
        <ArrowDown className="h-5 w-5" />
      </a>
    </section>
  );
}
