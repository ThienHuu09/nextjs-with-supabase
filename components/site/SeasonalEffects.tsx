"use client";

import { useEffect, useRef, useState } from "react";
import { CloudSnow, Eye, EyeOff, Flag, Leaf, Sparkles } from "lucide-react";
import { useDeviceType } from "@/lib/hooks/useDeviceType";
import {
  detectSeasonalTheme,
  getSeasonalThemeInfo,
  isValidWeatherThemeSetting,
  type SeasonalThemeId,
  type SeasonalThemeInfo,
  type WeatherThemeSetting,
} from "@/lib/seasonal-theme";
import { SeasonalDecorations } from "./SeasonalDecorations";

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
  secondaryColor?: string;
  side?: "left" | "right";
  kind: "primary" | "star" | "accent" | "candy";
}

function pickEdgeX(W: number, side: "left" | "right", marginRatio = 0.12): number {
  const margin = Math.max(42, Math.min(W * marginRatio, 150));
  if (side === "left") {
    return 10 + Math.random() * Math.max(20, margin - 14);
  }
  return W - margin + Math.random() * Math.max(20, margin - 14);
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
  // Fast soft glow halo without CPU-heavy ctx.shadowBlur
  ctx.globalAlpha = alpha * 0.25;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = alpha;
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

function drawFivePointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  color: string,
) {
  const innerR = outerR * 0.382;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function drawWavingVietnamFlag(
  ctx: CanvasRenderingContext2D,
  poleX: number,
  poleY: number,
  flagW: number,
  flagH: number,
  time: number,
  flipX = false,
) {
  ctx.save();
  ctx.translate(poleX, poleY);
  if (flipX) ctx.scale(-1, 1);

  // Flagpole
  ctx.strokeStyle = "#E2E8F0";
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(0, flagH + 26);
  ctx.stroke();

  // Golden finial ball
  ctx.fillStyle = "#FACC15";
  ctx.beginPath();
  ctx.arc(0, -7, 4, 0, Math.PI * 2);
  ctx.fill();

  // Waving red cloth drawn in smooth vertical strips
  const strips = 24;
  const waveAt = (t: number) =>
    Math.sin(t * 4.4 - time * 3.6) * (flagH * 0.11 * t) +
    Math.sin(t * 7.5 - time * 5.2) * (flagH * 0.03 * t);

  for (let i = 0; i < strips; i++) {
    const t0 = i / strips;
    const t1 = (i + 1) / strips;
    const x0 = t0 * flagW;
    const x1 = t1 * flagW;
    const y0 = waveAt(t0);
    const y1 = waveAt(t1);

    // Cloth shading from wave slope
    const shade = (y1 - y0) * 10;
    const r = Math.max(175, Math.min(240, Math.round(218 - shade)));
    const g = Math.max(20, Math.min(55, Math.round(37 - shade * 0.3)));
    const b = Math.max(18, Math.min(48, Math.round(29 - shade * 0.3)));

    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1 + 0.6, y1);
    ctx.lineTo(x1 + 0.6, y1 + flagH);
    ctx.lineTo(x0, y0 + flagH);
    ctx.closePath();
    ctx.fill();
  }

  // Golden 5-pointed star riding the cloth wave at center
  const starWaveY = waveAt(0.5);
  drawFivePointStar(
    ctx,
    flagW * 0.5,
    flagH * 0.5 + starWaveY,
    flagH * 0.3,
    "#FFFF00",
  );

  ctx.restore();
}

function drawCandy(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rot: number,
  color: string,
  stripe: string,
  alpha: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;

  // Left & right twisted wrapper wings
  ctx.fillStyle = stripe;
  ctx.beginPath();
  ctx.moveTo(-size * 0.75, 0);
  ctx.lineTo(-size * 1.45, -size * 0.45);
  ctx.lineTo(-size * 1.45, size * 0.45);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(size * 0.75, 0);
  ctx.lineTo(size * 1.45, -size * 0.45);
  ctx.lineTo(size * 1.45, size * 0.45);
  ctx.closePath();
  ctx.fill();

  // Candy body
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.85, size * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();

  // Center stripe
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = Math.max(1.4, size * 0.22);
  ctx.beginPath();
  ctx.moveTo(-size * 0.22, -size * 0.52);
  ctx.lineTo(size * 0.22, size * 0.52);
  ctx.stroke();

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
  ctx.bezierCurveTo(
    size * 0.85,
    -size * 0.4,
    size * 0.75,
    size * 0.55,
    0,
    size,
  );
  ctx.bezierCurveTo(
    -size * 0.75,
    size * 0.55,
    -size * 0.85,
    -size * 0.4,
    0,
    -size,
  );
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
  ctx.roundRect(
    -size * 0.45,
    -size * 0.6,
    size * 0.9,
    size * 1.15,
    size * 0.28,
  );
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
  const [serverSetting, setServerSetting] =
    useState<WeatherThemeSetting>("auto");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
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

    // Fetch Admin-configured weather theme override
    let active = true;
    fetch("/api/weather-theme", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && isValidWeatherThemeSetting(data.theme)) {
          setServerSetting(data.theme);
        }
      })
      .catch(() => {
        // Keep auto fallback
      });

    // Listen for instant live updates from AdminWeatherPanel
    const onThemeEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<string>).detail;
      if (isValidWeatherThemeSetting(detail)) {
        setServerSetting(detail);
      }
    };
    window.addEventListener("studio:weather-theme-changed", onThemeEvent);

    return () => {
      active = false;
      mq.removeEventListener("change", onChange);
      window.removeEventListener("studio:weather-theme-changed", onThemeEvent);
    };
  }, []);

  const theme: SeasonalThemeInfo | null = !mounted
    ? null
    : serverSetting === "off"
      ? null
      : serverSetting === "auto"
        ? detectSeasonalTheme()
        : getSeasonalThemeInfo(serverSetting);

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
    // Cap DPR to 1 for soft ambient weather particles (75% less pixel fill cost)
    const dpr = 1;

    const BUCKET = 12;
    let snowBins = Math.ceil(W / BUCKET) + 2;
    let snowHeight = new Float32Array(snowBins);
    const maxPile = isMobile ? 14 : 22;

    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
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

    const makePrimaryParticle = (randomY: boolean, idx: number): Particle => {
      const side: "left" | "right" = idx % 2 === 0 ? "left" : "right";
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

      if (id === "halloween") {
        // Candies strictly confined to left & right edges (never overlap center!)
        const candyColors = [
          ["#F97316", "#FDE047"],
          ["#A855F7", "#F472B6"],
          ["#22C55E", "#FEF08A"],
          ["#EF4444", "#FBBF24"],
          ["#EC4899", "#FDE68A"],
        ];
        const isBat = idx % 7 === 0;
        const pair = candyColors[Math.floor(Math.random() * candyColors.length)];
        return {
          x: pickEdgeX(W, side, isMobile ? 0.14 : 0.11),
          y: randomY ? Math.random() * H : -20 - Math.random() * 60,
          vx: (Math.random() - 0.5) * 0.25,
          vy: isBat ? 0.35 + Math.random() * 0.4 : 0.75 + Math.random() * 1.05,
          size: isBat ? 6 + Math.random() * 3.5 : 5.5 + Math.random() * 3.5,
          rot: Math.random() * Math.PI * 2,
          vrot: isBat ? 0.12 : (Math.random() - 0.5) * 0.04,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.7 + Math.random() * 0.25,
          color: pair[0],
          secondaryColor: pair[1],
          side,
          kind: isBat ? "accent" : "candy",
        };
      }

      if (id === "tet") {
        // Golden hoa mai on left side, pink hoa dao on right side (kept along side borders)
        const palette =
          side === "left"
            ? ["#FFD54F", "#FFCA28", "#FFE082"]
            : ["#FF80AB", "#F48FB1", "#FBCFE8"];
        return {
          x: pickEdgeX(W, side, isMobile ? 0.18 : 0.16),
          y,
          vx: (Math.random() - 0.5) * 0.35,
          vy: 0.65 + Math.random() * 0.9,
          size: 4.5 + Math.random() * 4.5,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.03,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.62 + Math.random() * 0.32,
          color: palette[Math.floor(Math.random() * palette.length)],
          side,
          kind: "primary",
        };
      }

      if (id === "vn_holiday") {
        // Gentle golden stars along margins around waving flags
        return {
          x: pickEdgeX(W, side, 0.18),
          y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.3,
          vy: -(0.2 + Math.random() * 0.35),
          size: 3.5 + Math.random() * 3.5,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 0.02,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.35 + Math.random() * 0.45,
          color: Math.random() < 0.7 ? "#FACC15" : "#FCA5A5",
          side,
          kind: "star",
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

      if (id === "mid_autumn") {
        return {
          x: pickEdgeX(W, side, isMobile ? 0.24 : 0.2),
          y: randomY ? Math.random() * H : H + 20 + Math.random() * 60,
          vx: (Math.random() - 0.5) * 0.3,
          vy: -(0.35 + Math.random() * 0.55),
          size: 6 + Math.random() * 5,
          rot: 0,
          vrot: 0,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.45 + Math.random() * 0.4,
          color: "#FBBF24",
          side,
          kind: "primary",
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
      ? id === "autumn" || id === "mid_autumn" || id === "halloween" || id === "vn_holiday"
        ? 8
        : 16
      : id === "autumn" || id === "mid_autumn" || id === "halloween" || id === "vn_holiday"
        ? 14
        : 30;

    const starCount =
      id === "winter" || id === "christmas"
        ? isMobile
          ? 6
          : 10
        : id === "tet" || id === "mid_autumn"
          ? isMobile
            ? 5
            : 8
          : 0;

    const particles: Particle[] = [];
    for (let i = 0; i < primaryCount; i++) {
      particles.push(makePrimaryParticle(true, i));
    }
    for (let i = 0; i < starCount; i++) {
      particles.push(makeBlizzardStar());
    }

    if (hasSnowPile) {
      for (let i = 0; i < snowBins; i++) {
        snowHeight[i] = 2.5 + Math.sin(i * 0.12) * 1.2 + Math.cos(i * 0.05) * 1;
      }
    }

    let rafId = 0;
    let tick = 0;
    let lastFrameTime = 0;
    const FRAME_INTERVAL_MS = 33; // Smooth 30fps cap (saves 50-75% GPU/CPU on 60/120Hz displays)

    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      if (document.hidden) return;
      if (now - lastFrameTime < FRAME_INTERVAL_MS) return;
      lastFrameTime = now;

      tick++;
      const timeSec = tick * 0.033;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.phase += 0.025;

        if (p.kind === "star") {
          p.x += p.vx + Math.sin(p.phase * 0.6) * 0.22;
          p.y += p.vy + Math.cos(p.phase * 0.5) * 0.16;
          p.rot += p.vrot;

          if (p.side) {
            // Keep edge-bound stars inside side strips
            if (p.y < -20) {
              p.y = H + 15;
              p.x = pickEdgeX(W, p.side, 0.18);
            }
          } else {
            if (p.x < -20) p.x = W + 20;
            if (p.x > W + 20) p.x = -20;
            if (p.y < -20) p.y = H + 20;
            if (p.y > H + 20) p.y = -20;
          }

          const twinkle =
            p.alpha * (0.45 + 0.55 * Math.sin(p.phase * 1.8));
          drawFourPointStar(ctx, p.x, p.y, p.size, p.rot, p.color, twinkle);
          continue;
        }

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
            const deposit = p.size * 0.34;
            for (let offset = -2; offset <= 2; offset++) {
              const idx = bin + offset;
              if (idx >= 0 && idx < snowBins) {
                const weight =
                  offset === 0 ? 1 : Math.abs(offset) === 1 ? 0.55 : 0.2;
                snowHeight[idx] = Math.min(
                  maxPile,
                  snowHeight[idx] + deposit * weight,
                );
              }
            }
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
        } else if (id === "halloween") {
          const edgeMargin = Math.max(42, Math.min(W * (isMobile ? 0.14 : 0.11), 150));
          p.x += p.vx + Math.sin(p.phase) * 0.35;
          p.y += p.vy;
          p.rot += p.vrot;

          // Clamp strictly to left or right edge so candies NEVER overlap center content
          if (p.side === "left") {
            if (p.x > edgeMargin) p.x = edgeMargin - 4;
            if (p.x < 8) p.x = 10;
          } else if (p.side === "right") {
            if (p.x < W - edgeMargin) p.x = W - edgeMargin + 4;
            if (p.x > W - 8) p.x = W - 10;
          }

          if (p.y > H + 24) {
            p.x = pickEdgeX(W, p.side ?? "left", isMobile ? 0.14 : 0.11);
            p.y = -20;
          }

          if (p.kind === "accent") {
            drawBat(ctx, p.x, p.y, p.size, p.rot * 5, p.alpha);
          } else {
            drawCandy(
              ctx,
              p.x,
              p.y,
              p.size,
              p.rot,
              p.color,
              p.secondaryColor ?? "#FEF08A",
              p.alpha,
            );
          }
        } else if (id === "tet") {
          p.x += p.vx + Math.sin(p.phase) * 0.45;
          p.y += p.vy;
          p.rot += p.vrot;
          if (p.y > H + 20) {
            p.x = pickEdgeX(W, p.side ?? "left", isMobile ? 0.18 : 0.16);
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
        } else if (id === "mid_autumn") {
          p.x += p.vx + Math.sin(p.phase * 0.8) * 0.3;
          p.y += p.vy;
          if (p.y < -30) {
            p.x = pickEdgeX(W, p.side ?? "left", isMobile ? 0.24 : 0.2);
            p.y = H + 24;
          }
          drawLantern(ctx, p.x, p.y, p.size, p.alpha);
        } else if (id === "spring") {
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
        } else {
          // Summer glowing fireflies
          p.x += p.vx + Math.sin(p.phase) * 0.35;
          p.y += p.vy;
          if (p.y < -15) {
            p.x = Math.random() * W;
            p.y = H + 10;
          }
          ctx.save();
          const glowAlpha = p.alpha * (0.4 + 0.6 * Math.sin(p.phase * 1.5));
          ctx.fillStyle = p.color;
          ctx.globalAlpha = glowAlpha * 0.28;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 2.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = glowAlpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Waving Vietnam Flags on National Holidays (top-left & top-right margins)
      if (id === "vn_holiday") {
        const flagW = isMobile ? 56 : 84;
        const flagH = Math.round(flagW * 0.66);
        const topY = isMobile ? 86 : 94;
        drawWavingVietnamFlag(ctx, 16, topY, flagW, flagH, timeSec, false);
        if (!isMobile) {
          drawWavingVietnamFlag(ctx, W - 16, topY, flagW, flagH, timeSec + 0.9, true);
        }
      }

      // Smooth & draw accumulated snowbank along bottom of screen
      if (hasSnowPile) {
        if (tick % 6 === 0) {
          for (let i = 1; i < snowBins - 1; i++) {
            snowHeight[i] =
              snowHeight[i - 1] * 0.22 +
              snowHeight[i] * 0.56 +
              snowHeight[i + 1] * 0.22;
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
        : theme.id === "vn_holiday"
          ? Flag
          : Sparkles;

  return (
    <>
      {enabled && (
        <>
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-30 h-full w-full [contain:strict]"
          />
          <SeasonalDecorations themeId={theme.id} />
        </>
      )}

      {/* Subtle weather effect toggle pill (bottom-left, accessible on both Mobile & PC) */}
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
        className="fixed bottom-4 left-3 z-30 inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-line)] bg-[#090822]/80 px-2.5 py-1.5 text-[11px] font-semibold text-[var(--brand-mu)] backdrop-blur-md transition-all hover:border-[var(--brand-a4)]/60 hover:text-white sm:px-3"
      >
        <SeasonIcon className="h-3.5 w-3.5 text-[var(--brand-a4)]" />
        <span className="hidden sm:inline">{theme.badge}</span>
        {enabled ? (
          <Eye className="h-3 w-3 opacity-70" />
        ) : (
          <EyeOff className="h-3 w-3 opacity-50" />
        )}
      </button>
    </>
  );
}
