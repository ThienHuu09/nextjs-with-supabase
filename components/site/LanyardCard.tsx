"use client";

import { useEffect, useRef, useState } from "react";
import { RotateCw } from "lucide-react";
import { useDeviceType } from "@/lib/hooks/useDeviceType";
import type { MemberWithPortfolio } from "@/lib/types";

interface LanyardTheme {
  label: string;
  strapText: string;
  cardBg: string;
  accent: string;
  band: string;
  dots: [string, string, string];
  handle: string;
}

const THEMES: LanyardTheme[] = [
  {
    label: "PORTFOLIO 2026",
    strapText:
      "AI & Robotics • FPT AI&Robotics Challenge • First Tech Challenge • SOICT 2026 • AIC HCM 2026",
    cardBg: "#F1EEFF",
    accent: "#5B4BEF",
    band: "#B9AEFF",
    dots: ["#C9C1FF", "#8C7BFF", "#5B4BEF"],
    handle: "ThienHuu09",
  },
  {
    label: "MARKETING & MEDIA",
    strapText:
      "Marketing & Truyền thông • Slide & Poster Design • Creative Direction • Brand Storytelling",
    cardBg: "#F1EEFF",
    accent: "#7C6CFF",
    band: "#C9C1FF",
    dots: ["#E0DAFF", "#A99BFF", "#7C6CFF"],
    handle: "@_za.khens",
  },
  {
    label: "AI & VOAI TOP 48",
    strapText:
      "VOAI Top 48 Quốc gia • Top 19 TP.HCM • 77/100 Điểm • AI & Slide Engineering",
    cardBg: "#F1EEFF",
    accent: "#4B3FD1",
    band: "#A99BFF",
    dots: ["#C9C1FF", "#7C6CFF", "#4B3FD1"],
    handle: "VOAI 77/100",
  },
];

function getLuminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

interface RopePoint {
  x: number;
  y: number;
  px: number;
  py: number;
  w: number;
}

export function LanyardCard({
  member,
  index,
}: {
  member: MemberWithPortfolio;
  index: number;
}) {
  const theme = THEMES[index % THEMES.length];
  const { isMobile } = useDeviceType();

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);
  const clipRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const flipTargetRef = useRef(0);
  const flipAngleRef = useRef(0);
  const flipVelRef = useRef(0);
  const dragRef = useRef<{
    x: number;
    y: number;
    ox: number;
    oy: number;
    sx: number;
    sy: number;
    t: number;
    lx: number;
    dx: number;
    moved: number;
  } | null>(null);
  const pointsRef = useRef<RopePoint[]>([]);
  const visibleRef = useRef(true);

  useEffect(() => {
    const lan = containerRef.current;
    const cv = canvasRef.current;
    const badge = badgeRef.current;
    const clip = clipRef.current;
    if (!lan || !cv || !badge || !clip) return;

    const cx = cv.getContext("2d");
    if (!cx) return;

    const RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const FONT = '700 12px "Be Vietnam Pro", system-ui, sans-serif';
    const SW = 36;
    const N = 14;

    let chs: string[] = [];
    let cw: number[] = [];
    let tw = 1;

    const measure = () => {
      cx.font = FONT;
      chs = [...(theme.strapText.trim().toUpperCase() + "   •   ")];
      cw = chs.map((c) => cx.measureText(c).width + 2.2);
      tw = Math.max(
        1,
        cw.reduce((a, b) => a + b, 0),
      );
    };

    let W = 0;
    let H = 0;
    let dpr = 1;
    let seg = 16;
    let CH = 330;
    let scroll = index * 90;

    const init = () => {
      const r = lan.getBoundingClientRect();
      W = r.width;
      H = r.height;
      if (!W || !H) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = W * dpr;
      cv.height = H * dpr;
      CH = badge.offsetHeight || 330;
      const ropeLen = Math.max(96, Math.min(H * 0.24, 145));
      seg = ropeLen / N;

      const pts: RopePoint[] = [];
      for (let i = 0; i <= N; i++) {
        pts.push({
          x: W / 2,
          y: -8 + i * seg,
          px: W / 2,
          py: -8 + i * seg,
          w: i ? 1 : 0,
        });
      }
      const anchor = pts[N];
      const tilt = RM ? 0 : index % 2 === 0 ? 0.45 : -0.45;
      const cx0 = anchor.x + (Math.sin(tilt) * CH) / 2;
      const cy0 = anchor.y + (Math.cos(tilt) * CH) / 2;
      pts.push({ x: cx0, y: cy0, px: cx0, py: cy0, w: 0.3 });
      pointsRef.current = pts;
      measure();
    };

    const step = () => {
      const P = pointsRef.current;
      if (!P.length) return;
      const c = P[N + 1];

      for (let i = 1; i < P.length; i++) {
        const p = P[i];
        let vx = (p.x - p.px) * 0.99;
        let vy = (p.y - p.py) * 0.99;
        const m = Math.hypot(vx, vy);
        if (m > 42) {
          vx *= 42 / m;
          vy *= 42 / m;
        }
        p.px = p.x;
        p.py = p.y;
        p.x += vx;
        p.y += vy + 0.85;
      }

      const drag = dragRef.current;
      c.w = drag ? 0 : 0.3;
      if (drag) {
        c.px = c.x;
        c.py = c.y;
        c.x = drag.x;
        c.y = drag.y;
      }

      for (let k = 0; k < 14; k++) {
        for (let i = 1; i < P.length; i++) {
          const a = P[i - 1];
          const b = P[i];
          const L = i > N ? CH * 0.5 : seg;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 1e-3;
          const s = (d - L) / d / (a.w + b.w);
          a.x += dx * s * a.w;
          a.y += dy * s * a.w;
          b.x -= dx * s * b.w;
          b.y -= dy * s * b.w;
        }
      }

      if (drag) {
        flipTargetRef.current = Math.round(flipAngleRef.current / 180) * 180;
      }
      flipVelRef.current += (flipTargetRef.current - flipAngleRef.current) * 0.022;
      flipVelRef.current *= 0.88;
      flipAngleRef.current += flipVelRef.current;

      if (!RM) scroll += 0.78;
    };

    const draw = () => {
      const P = pointsRef.current;
      if (!P.length) return;

      cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cx.clearRect(0, 0, W, H);
      const pts = P.slice(0, N + 1);
      const e = pts[N];

      const tracePath = () => {
        cx.beginPath();
        cx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < N; i++) {
          cx.quadraticCurveTo(
            pts[i].x,
            pts[i].y,
            (pts[i].x + pts[i + 1].x) / 2,
            (pts[i].y + pts[i + 1].y) / 2,
          );
        }
        cx.lineTo(e.x, e.y);
      };

      cx.lineJoin = "round";
      cx.lineCap = "butt";
      tracePath();
      cx.strokeStyle = "rgba(0,0,0,0.38)";
      cx.lineWidth = SW + 3;
      cx.stroke();

      tracePath();
      cx.strokeStyle = theme.band;
      cx.lineWidth = SW;
      cx.stroke();

      tracePath();
      cx.strokeStyle = "rgba(255,255,255,0.2)";
      cx.lineWidth = SW * 0.32;
      cx.stroke();

      const cum = [0];
      for (let i = 1; i < pts.length; i++) {
        cum.push(
          cum[i - 1] +
            Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y),
        );
      }
      const total = cum[N];
      let j = 1;
      let s = (scroll % tw) - tw;
      let ci = 0;

      cx.font = FONT;
      cx.fillStyle = getLuminance(theme.band) > 0.42 ? "#070A1A" : "#ffffff";
      cx.textAlign = "center";
      cx.textBaseline = "middle";

      while (s < total && cw.length > 0) {
        const w = cw[ci];
        const m = s + w / 2;
        if (m > 8 && m < total - 8) {
          while (j < N && cum[j] < m) j++;
          const a = pts[j - 1];
          const b = pts[j];
          const t = (m - cum[j - 1]) / (cum[j] - cum[j - 1] || 1);
          cx.save();
          cx.translate(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
          cx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
          cx.fillText(chs[ci], 0, 0);
          cx.restore();
        }
        s += w;
        ci = (ci + 1) % cw.length;
      }

      const c = P[N + 1];
      const th = Math.atan2(-(c.x - e.x), c.y - e.y);
      badge.style.transform = `translate(${e.x}px, ${e.y}px) rotate(${th}rad) perspective(900px) rotateY(${flipAngleRef.current}deg)`;
      clip.style.transform = `translate(${e.x}px, ${e.y}px) rotate(${th}rad)`;
    };

    let rafId = 0;
    let last = performance.now();
    let acc = 0;

    const frame = (t: number) => {
      rafId = requestAnimationFrame(frame);
      if (!visibleRef.current || document.hidden) {
        last = t;
        return;
      }
      acc += Math.min(t - last, 50);
      last = t;
      while (acc >= 16.67) {
        step();
        acc -= 16.67;
      }
      draw();
    };

    init();
    if (document.fonts) {
      document.fonts.ready.then(measure);
    }

    const resizeObs = new ResizeObserver(init);
    resizeObs.observe(lan);

    const io = new IntersectionObserver((entries) => {
      visibleRef.current = entries[0]?.isIntersecting ?? true;
    });
    io.observe(lan);

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObs.disconnect();
      io.disconnect();
    };
  }, [index, theme]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("a, button")) return;
    const lan = containerRef.current;
    const badge = badgeRef.current;
    const P = pointsRef.current;
    if (!lan || !badge || !P.length) return;

    badge.setPointerCapture(e.pointerId);
    const r = lan.getBoundingClientRect();
    const c = P[P.length - 1];
    dragRef.current = {
      x: c.x,
      y: c.y,
      ox: c.x - (e.clientX - r.left),
      oy: c.y - (e.clientY - r.top),
      sx: e.clientX,
      sy: e.clientY,
      t: performance.now(),
      lx: e.clientX,
      dx: 0,
      moved: 0,
    };
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const lan = containerRef.current;
    if (!drag || !lan) return;
    const r = lan.getBoundingClientRect();
    drag.x = e.clientX - r.left + drag.ox;
    drag.y = e.clientY - r.top + drag.oy;
    drag.dx = e.clientX - drag.lx;
    drag.lx = e.clientX;
    flipAngleRef.current += drag.dx * 0.35;
    drag.moved = Math.max(
      drag.moved,
      Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy),
    );
  };

  const handlePointerUp = () => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    setIsDragging(false);

    if (drag.moved < 6 && performance.now() - drag.t < 400) {
      flipTargetRef.current =
        Math.round(flipAngleRef.current / 180) * 180 + 180;
    } else {
      flipTargetRef.current =
        Math.round((flipAngleRef.current + drag.dx * 6) / 180) * 180;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const P = pointsRef.current;
    if (!P.length) return;
    const c = P[P.length - 1];
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      flipTargetRef.current =
        Math.round(flipTargetRef.current / 180) * 180 + 180;
    } else if (e.key === "ArrowLeft") {
      c.px += 10;
    } else if (e.key === "ArrowRight") {
      c.px -= 10;
    }
  };

  const triggerFlip = () => {
    flipTargetRef.current = Math.round(flipTargetRef.current / 180) * 180 + 180;
  };

  const cardTextColor =
    getLuminance(theme.cardBg) > 0.5 ? "#070A1A" : "#FFFFFF";
  const accentTextColor =
    getLuminance(theme.accent) > 0.42 ? "#070A1A" : "#FFFFFF";
  const backItems = member.portfolio_items.slice(0, 4);

  return (
    <div className="relative flex flex-col items-center">
      {/* Glow behind lanyard */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[46%] h-72 w-72 -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl"
        style={{
          background:
            "radial-gradient(circle, rgba(140,123,255,0.34), rgba(91,75,239,0.16) 45%, transparent 72%)",
        }}
      />

      {/* Lanyard Stage */}
      <div
        ref={containerRef}
        className={`relative w-full max-w-[320px] select-none overflow-visible transition-[height] duration-300 ${
          isMobile ? "h-[430px]" : "h-[510px]"
        }`}
      >
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full"
        />

        {/* Metallic clip */}
        <div
          ref={clipRef}
          aria-hidden="true"
          className="pointer-events-none absolute -left-[11px] -top-[22px] z-[2] h-[42px] w-[22px] origin-[50%_0] rounded-b-[10px] rounded-t-[7px] shadow-[0_6px_10px_-4px_rgba(0,0,0,0.65)]"
          style={{
            background: "linear-gradient(90deg, #8C93B8, #F2F4FF 45%, #9AA1C6)",
          }}
        />

        {/* 3D Badge */}
        <div
          ref={badgeRef}
          tabIndex={0}
          role="button"
          aria-label={`Thẻ đeo của ${member.full_name}. Kéo để lắc, nhấn để lật thẻ.`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onKeyDown={handleKeyDown}
          className={`absolute -left-[120px] top-0 z-[3] h-[340px] w-[240px] origin-[50%_0] touch-none select-none will-change-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-a4)] ${
            isDragging ? "cursor-grabbing" : "cursor-grab"
          }`}
          style={{ transformStyle: "preserve-3d" }}
        >
          {/* FRONT FACE */}
          <div
            className="absolute inset-0 flex flex-col items-center overflow-hidden rounded-[22px] px-4 pb-3.5 shadow-[0_32px_48px_-22px_rgba(0,0,0,0.72),inset_0_0_0_1px_rgba(255,255,255,0.28)]"
            style={{
              backgroundColor: theme.cardBg,
              color: cardTextColor,
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
            }}
          >
            {/* Slot hole */}
            <span className="absolute left-1/2 top-3 z-[3] -ml-[26px] h-[10px] w-[52px] rounded-md bg-[#070A1A]/55" />

            {/* Header gradient */}
            <div
              className="absolute inset-x-0 top-0 flex h-[116px] justify-center pt-7 font-display text-[11px] font-extrabold tracking-[0.14em]"
              style={{
                background: `linear-gradient(135deg, ${theme.accent}, color-mix(in srgb, ${theme.accent} 52%, #3B2FD0))`,
                color: accentTextColor,
              }}
            >
              <span>{theme.label}</span>
            </div>

            {/* Avatar photo */}
            <div
              className="relative z-[1] mt-[58px] h-[176px] w-[158px] overflow-hidden rounded-[20px] shadow-[0_14px_26px_-14px_rgba(0,0,0,0.55)]"
              style={{ border: `5px solid ${theme.cardBg}` }}
            >
              {member.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={member.avatar_url}
                  alt={member.full_name}
                  draggable={false}
                  className="pointer-events-none block h-full w-full object-cover object-top"
                />
              ) : (
                <div
                  className="grid h-full w-full place-items-center font-display text-5xl font-extrabold text-white"
                  style={{ backgroundColor: theme.accent }}
                >
                  {member.full_name.charAt(0)}
                </div>
              )}
            </div>

            <h3 className="mt-2 text-center font-display text-[18px] font-extrabold leading-tight">
              {member.full_name}
            </h3>
            <p className="mt-0.5 line-clamp-2 px-1 text-center text-[11px] font-semibold leading-tight opacity-75">
              {member.role}
            </p>

            <div className="mt-auto flex items-center gap-1.5 text-[11px] font-semibold opacity-80">
              <i
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: theme.dots[0] }}
              />
              <i
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: theme.dots[1] }}
              />
              <i
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: theme.dots[2] }}
              />
              <span className="ml-1.5">{theme.handle}</span>
            </div>
          </div>

          {/* BACK FACE */}
          <div
            className="absolute inset-0 flex flex-col overflow-hidden rounded-[22px] border border-white/15 bg-[#07061A] px-[18px] pb-4 pt-10 text-[#C5C9FF] shadow-[0_32px_48px_-22px_rgba(0,0,0,0.75)]"
            style={{
              transform: "rotateY(180deg)",
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
            }}
          >
            <span className="absolute left-1/2 top-3 z-[3] -ml-[26px] h-[10px] w-[52px] rounded-md bg-white/20" />

            <h4 className="mb-3 font-display text-base font-extrabold text-[#C9C1FF]">
              {backItems.length > 0 ? "Thành tích nổi bật" : "Giới thiệu"}
            </h4>

            {backItems.length > 0 ? (
              <ul className="space-y-2.5 overflow-hidden">
                {backItems.map((item, i) => (
                  <li
                    key={item.id}
                    className="relative pl-4 text-[11px] leading-[1.35]"
                  >
                    <span
                      className="absolute left-0 top-[4px] h-2 w-2 rounded-full"
                      style={{
                        backgroundColor:
                          theme.dots[i % theme.dots.length] ?? "#C9C1FF",
                      }}
                    />
                    <b className="block truncate text-[12px] font-bold text-white">
                      {item.title}
                    </b>
                    <span className="line-clamp-1 opacity-85">
                      {item.badge || item.description}
                      {item.year ? ` · ${item.year}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs leading-relaxed text-[#B7B2E6]">
                {member.bio || member.role}
              </p>
            )}

            <div className="mt-auto border-t border-white/15 pt-2.5 text-[11px] leading-snug">
              <div className="truncate font-semibold text-white">
                {member.full_name}
              </div>
              {member.external_url ? (
                <a
                  href={member.external_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 inline-block font-semibold text-[#C9C1FF] underline underline-offset-2 hover:text-white"
                >
                  Xem portfolio →
                </a>
              ) : (
                <span className="text-[#B7B2E6]">{member.role}</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Flip button below lanyard */}
      <button
        type="button"
        onClick={triggerFlip}
        className="relative z-10 -mt-3 inline-flex min-h-[42px] items-center gap-2 rounded-full border border-white/30 bg-[#070A1A]/75 px-5 text-sm font-semibold text-white backdrop-blur-md transition-all hover:border-[var(--brand-a4)] hover:bg-[var(--brand-a4)] hover:text-[var(--brand-ink)]"
      >
        <RotateCw className="h-4 w-4" />
        <span>Lật thẻ · Kéo để lắc</span>
      </button>
    </div>
  );
}
