"use client";

import { useEffect, useRef, useState } from "react";
import { CloudSnow, Eye, EyeOff, Leaf, Sparkles } from "lucide-react";
import { useDeviceType } from "@/lib/hooks/useDeviceType";
import {
  detectSeasonalTheme,
  type SeasonalThemeId,
  type SeasonalThemeInfo,
} from "@/lib/seasonal-theme";

const STORAGE_KEY = "studio_weather_fx_v1";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  phase: number;
  alpha: number;
  color: string;
  kind: "primary" | "star" | "accent";
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  color: string,
  alpha: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = r * 2.2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const radius = i % 2 === 0 ? r : r * 0.24;
    const px = Math.cos(angle) * radius;
    const py = Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawAutumnLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rot: number,
  tilt: number,
  color: string,
  alpha: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(1, Math.max(0.32, Math.abs(Math.cos(tilt))));
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.bezierCurveTo(size * 0.85, -size * 0.4, size * 0.75, size * 0.55, 0, size);
  ctx.bezierCurveTo(-size * 0.75, size * 0.55, -size * 0.85, -size * 0.4, 0, -size);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.85);
  ctx.lineTo(0, size * 0.9);
  ctx.stroke();
  ctx.restore();
}

function drawBlossomPetal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rot: number,
  tilt: number,
  color: string,
  alpha: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(1, Math.max(0.35, Math.abs(Math.cos(tilt))));
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.65, size, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLantern(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  alpha: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  const grad = ctx.createRadialGradient(0, 0, size * 0.15, 0, 0, size * 1.4);
  grad.addColorStop(0, "rgba(255, 232, 148, 0.95)");
  grad.addColorStop(0.55, "rgba(249, 115, 22, 0.65)");
  grad.addColorStop(1, "rgba(249, 115, 22, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, size * 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#F59E0B";
  ctx.beginPath();
  ctx.roundRect(-size * 0.45, -size * 0.6, size * 0.9, size * 1.15, size * 0.28);
  ctx.fill();
  ctx.restore();
}

function drawBat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  wingPhase: number,
  alpha: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "#F97316";
  const flap = Math.sin(wingPhase) * size * 0.45;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-size * 0.6, -size * 0.6 + flap, -size * 1.25, flap);
  ctx.quadraticCurveTo(-size * 0.6, size * 0.25, 0, size * 0.2);
  ctx.quadraticCurveTo(size * 0.6, size * 0.25, size * 1.25, flap);
  ctx.quadraticCurveTo(size * 0.6, -size * 0.6 + flap, 0, 0);
  ctx.fill();
  ctx.restore();
}

export function SeasonalEffects() {
  const { isMobile } = useDeviceType();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [enabled, setEnabled] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [theme, setTheme] = useState<SeasonalThemeInfo | null>(null);

  useEffect(() => {
    setTheme(detectSeasonalTheme());
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "off") setEnabled(false);
    } catch {
      // Ignore storage errors
    }
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const toggleEnabled = () => {
    setEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "on" : "off");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (!enabled || reducedMotion || !theme) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const id: SeasonalThemeId = theme.id;
    const hasSnowPile = id === "winter" || id === "christmas";

    let W = window.innerWidth;
    let H = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const BUCKET = 6;
    let snowBins = Math.ceil(W / BUCKET) + 2;
    let snowHeight = new Float32Array(snowBins);
    const maxPile = isMobile ? 16 : 26;

    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      const newBins = Math.ceil(W / BUCKET) + 2;
      const nextHeight = new Float32Array(newBins);
      for (let i = 0; i < Math.min(newBins, snowHeight.length); i++) {
        nextHeight[i] = Math.min(snowHeight[i], maxPile);
      }
      snowBins = newBins;
      snowHeight = nextHeight;
    };

    resize();
    window.addEventListener("resize", resize, { passive: true });

    const makePrimaryParticle = (randomY: boolean): Particle => {
      const x = Math.random() * W;
      const y = randomY ? Math.random() * H : -16 - Math.random() * 40;

      if (id === "winter" || id === "christmas") {
        const size = 1.6 + Math.random() * (isMobile ? 2.4 : 3.2);
        return {
          x,
          y,
          vx: (Math.random() - 0.5) * 0.55,
          vy: 0.55 + Math.random() * 1.15,
          size,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.02,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.45 + Math.random() * 0.48,
          color: "#F0F4FF",
          kind: "primary",
        };
      }

      if (id === "autumn") {
        const palette = ["#F59E0B", "#EA580C", "#D97706", "#EF4444", "#FBBF24"];
        return {
          x,
          y,
          vx: 0.25 + Math.random() * 0.65,
          vy: 0.75 + Math.random() * 1.1,
          size: 6 + Math.random() * 6,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.035,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.55 + Math.random() * 0.35,
          color: palette[Math.floor(Math.random() * palette.length)],
          kind: "primary",
        };
      }

      if (id === "tet") {
        const palette = ["#FFD54F", "#FFCA28", "#FF80AB", "#F48FB1", "#FFE082"];
        return {
          x,
          y,
          vx: (Math.random() - 0.35) * 0.6,
          vy: 0.65 + Math.random() * 0.95,
          size: 4.5 + Math.random() * 4.5,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.03,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.58 + Math.random() * 0.35,
          color: palette[Math.floor(Math.random() * palette.length)],
          kind: "primary",
        };
      }

      if (id === "mid_autumn") {
        return {
          x,
          y: randomY ? Math.random() * H : H + 20 + Math.random() * 60,
          vx: (Math.random() - 0.5) * 0.35,
          vy: -(0.35 + Math.random() * 0.55),
          size: 6 + Math.random() * 5,
          rot: 0,
          vrot: 0,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.4 + Math.random() * 0.4,
          color: "#FBBF24",
          kind: "primary",
        };
      }

      if (id === "halloween") {
        const isBat = Math.random() < 0.28;
        return {
          x,
          y: randomY ? Math.random() * H : isBat ? Math.random() * H * 0.6 : H + 20,
          vx: isBat ? (Math.random() < 0.5 ? -1 : 1) * (0.7 + Math.random() * 0.8) : (Math.random() - 0.5) * 0.4,
          vy: isBat ? (Math.random() - 0.5) * 0.25 : -(0.35 + Math.random() * 0.5),
          size: isBat ? 6 + Math.random() * 4 : 2 + Math.random() * 2.5,
          rot: 0,
          vrot: 0.08 + Math.random() * 0.06,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.35 + Math.random() * 0.4,
          color: Math.random() < 0.5 ? "#F97316" : "#C084FC",
          kind: isBat ? "accent" : "primary",
        };
      }

      if (id === "spring") {
        const palette = ["#F9A8D4", "#FBCFE8", "#C9C1FF", "#FDA4AF"];
        return {
          x,
          y,
          vx: 0.2 + Math.random() * 0.5,
          vy: 0.55 + Math.random() * 0.75,
          size: 4 + Math.random() * 3.5,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.03,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.5 + Math.random() * 0.35,
          color: palette[Math.floor(Math.random() * palette.length)],
          kind: "primary",
        };
      }

      // Summer fireflies
      return {
        x,
        y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.4,
        vy: -(0.15 + Math.random() * 0.35),
        size: 2 + Math.random() * 2.2,
        rot: 0,
        vrot: 0,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.35 + Math.random() * 0.45,
        color: Math.random() < 0.5 ? "#FDE047" : "#C9C1FF",
        kind: "primary",
      };
    };

    const makeBlizzardStar = (): Particle => {
      const christmasColors = ["#FFFFFF", "#C9C1FF", "#FDE047", "#A99BFF"];
      const winterColors = ["#FFFFFF", "#E0E7FF", "#C9C1FF"];
      const colors = id === "christmas" ? christmasColors : winterColors;
      return {
        x: Math.random() * W,
        y: Math.random() * H,
        vx: (Math.random() - 0.5) * 0.42,
        vy: (Math.random() - 0.5) * 0.32,
        size: 3.5 + Math.random() * (isMobile ? 4 : 5.5),
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.015,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.25 + Math.random() * 0.55,
        color: colors[Math.floor(Math.random() * colors.length)],
        kind: "star",
      };
    };

    const primaryCount = isMobile
      ? id === "autumn" || id === "mid_autumn"
        ? 16
        : 34
      : id === "autumn" || id === "mid_autumn"
        ? 26
        : 62;

    const starCount =
      id === "winter" || id === "christmas"
        ? isMobile
          ? 14
          : 26
        : id === "tet" || id === "mid_autumn"
          ? isMobile
            ? 8
            : 14
          : 0;

    const particles: Particle[] = [];
    for (let i = 0; i < primaryCount; i++) {
      particles.push(makePrimaryParticle(true));
    }
    for (let i = 0; i < starCount; i++) {
      particles.push(makeBlizzardStar());
    }

    // Seed a very gentle initial snow edge so winter/christmas looks atmospheric right away
    if (hasSnowPile) {
      for (let i = 0; i < snowBins; i++) {
        snowHeight[i] = 2.5 + Math.sin(i * 0.12) * 1.2 + Math.cos(i * 0.05) * 1;
      }
    }

    let rafId = 0;
    let tick = 0;

    const render = () => {
      rafId = requestAnimationFrame(render);
      if (document.hidden) return;

      tick++;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.phase += 0.025;

        if (p.kind === "star") {
          // Gentle blizzard stars drifting & twinkling around the screen
          p.x += p.vx + Math.sin(p.phase * 0.6) * 0.22;
          p.y += p.vy + Math.cos(p.phase * 0.5) * 0.16;
          p.rot += p.vrot;

          if (p.x < -20) p.x = W + 20;
          if (p.x > W + 20) p.x = -20;
          if (p.y < -20) p.y = H + 20;
          if (p.y > H + 20) p.y = -20;

          const twinkle =
            p.alpha * (0.45 + 0.55 * Math.sin(p.phase * 1.8));
          drawFourPointStar(ctx, p.x, p.y, p.size, p.rot, p.color, twinkle);
          continue;
        }

        // Primary seasonal particles
        if (hasSnowPile) {
          p.x += p.vx + Math.sin(p.phase) * 0.45;
          p.y += p.vy;

          if (p.x < -10) p.x = W + 10;
          if (p.x > W + 10) p.x = -10;

          const bin = Math.max(
            0,
            Math.min(snowBins - 1, Math.floor(p.x / BUCKET)),
          );
          const groundY = H - snowHeight[bin];

          if (p.y >= groundY) {
            // Deposit snowflake onto the bottom snowbank
            const deposit = p.size * 0.34;
            for (let offset = -2; offset <= 2; offset++) {
              const idx = bin + offset;
              if (idx >= 0 && idx < snowBins) {
                const weight = offset === 0 ? 1 : Math.abs(offset) === 1 ? 0.55 : 0.2;
                snowHeight[idx] = Math.min(
                  maxPile,
                  snowHeight[idx] + deposit * weight,
                );
              }
            }
            // Respawn at top
            p.x = Math.random() * W;
            p.y = -8 - Math.random() * 30;
            continue;
          }

          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (id === "autumn") {
          p.x += p.vx + Math.sin(p.phase) * 0.85;
          p.y += p.vy;
          p.rot += p.vrot;
          if (p.y > H + 24 || p.x > W + 30) {
            p.x = Math.random() * W - W * 0.1;
            p.y = -20;
          }
          drawAutumnLeaf(
            ctx,
            p.x,
            p.y,
            p.size,
            p.rot,
            p.phase * 1.1,
            p.color,
            p.alpha,
          );
        } else if (id === "tet" || id === "spring") {
          p.x += p.vx + Math.sin(p.phase) * 0.7;
          p.y += p.vy;
          p.rot += p.vrot;
          if (p.y > H + 20 || p.x > W + 24 || p.x < -24) {
            p.x = Math.random() * W;
            p.y = -16;
          }
          drawBlossomPetal(
            ctx,
            p.x,
            p.y,
            p.size,
            p.rot,
            p.phase,
            p.color,
            p.alpha,
          );
        } else if (id === "mid_autumn") {
          p.x += p.vx + Math.sin(p.phase * 0.8) * 0.3;
          p.y += p.vy;
          if (p.y < -30) {
            p.x = Math.random() * W;
            p.y = H + 24;
          }
          drawLantern(ctx, p.x, p.y, p.size, p.alpha);
        } else if (id === "halloween") {
          p.x += p.vx;
          p.y += p.vy + Math.sin(p.phase) * 0.3;
          if (p.kind === "accent") {
            p.rot += p.vrot;
            if (p.x < -30) p.x = W + 25;
            if (p.x > W + 30) p.x = -25;
            drawBat(ctx, p.x, p.y, p.size, p.rot * 6, p.alpha);
          } else {
            if (p.y < -20) {
              p.x = Math.random() * W;
              p.y = H + 15;
            }
            ctx.save();
            ctx.globalAlpha = p.alpha * (0.6 + 0.4 * Math.sin(p.phase));
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        } else {
          // Summer glowing fireflies
          p.x += p.vx + Math.sin(p.phase) * 0.35;
          p.y += p.vy;
          if (p.y < -15) {
            p.x = Math.random() * W;
            p.y = H + 10;
          }
          ctx.save();
          ctx.globalAlpha = p.alpha * (0.4 + 0.6 * Math.sin(p.phase * 1.5));
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Smooth & draw accumulated snowbank along bottom of screen (Google Antigravity style)
      if (hasSnowPile) {
        if (tick % 6 === 0) {
          for (let i = 1; i < snowBins - 1; i++) {
            snowHeight[i] =
              snowHeight[i - 1] * 0.22 +
              snowHeight[i] * 0.56 +
              snowHeight[i + 1] * 0.22;
            // Very gentle melt so pile stays fresh and never blocks UI
            if (snowHeight[i] > maxPile * 0.72) {
              snowHeight[i] -= 0.015;
            }
          }
        }

        const grad = ctx.createLinearGradient(0, H - maxPile - 4, 0, H);
        grad.addColorStop(0, "rgba(242, 246, 255, 0.85)");
        grad.addColorStop(0.45, "rgba(214, 224, 255, 0.55)");
        grad.addColorStop(1, "rgba(186, 198, 255, 0.3)");

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let i = 0; i < snowBins; i++) {
          const x = i * BUCKET;
          const y = H - snowHeight[i];
          if (i === 0) {
            ctx.lineTo(x, y);
          } else {
            const prevX = (i - 1) * BUCKET;
            const prevY = H - snowHeight[i - 1];
            ctx.quadraticCurveTo(
              prevX,
              prevY,
              (prevX + x) * 0.5,
              (prevY + y) * 0.5,
            );
          }
        }
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();

        // Crisp icy top highlight line
        ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.restore();
      }
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [enabled, reducedMotion, isMobile, theme]);

  if (reducedMotion || !theme) return null;

  const SeasonIcon =
    theme.id === "winter" || theme.id === "christmas"
      ? CloudSnow
      : theme.id === "autumn"
        ? Leaf
        : Sparkles;

  return (
    <>
      {enabled && (
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-30 h-full w-full"
        />
      )}

      {/* Subtle weather effect toggle pill (bottom-left, unobtrusive) */}
      <button
        type="button"
        onClick={toggleEnabled}
        title={
          enabled
            ? `Đang bật hiệu ứng ${theme.label} — bấm để tắt`
            : `Đang tắt hiệu ứng ${theme.label} — bấm để bật`
        }
        aria-label={
          enabled
            ? `Tắt hiệu ứng thời tiết ${theme.label}`
            : `Bật hiệu ứng thời tiết ${theme.label}`
        }
        className="fixed bottom-4 left-3 z-30 hidden items-center gap-1.5 rounded-full border border-[var(--brand-line)] bg-[#090822]/75 px-3 py-1.5 text-[11px] font-semibold text-[var(--brand-mu)] backdrop-blur-md transition-all hover:border-[var(--brand-a4)]/60 hover:text-white sm:inline-flex"
      >
        <SeasonIcon className="h-3.5 w-3.5 text-[var(--brand-a4)]" />
        <span>{theme.badge}</span>
        {enabled ? (
          <Eye className="h-3 w-3 opacity-70" />
        ) : (
          <EyeOff className="h-3 w-3 opacity-50" />
        )}
      </button>
    </>
  );
}
