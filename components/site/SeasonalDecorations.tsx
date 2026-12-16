"use client";

import type { SeasonalThemeId } from "@/lib/seasonal-theme";

function PumpkinSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 80 76"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Stem */}
      <path
        d="M38 14 C37 7, 43 4, 47 7 C44 10, 43 13, 43 17"
        stroke="#2E7D32"
        strokeWidth="5"
        strokeLinecap="round"
      />
      {/* Pumpkin lobes */}
      <ellipse cx="22" cy="44" rx="15" ry="23" fill="#EA580C" />
      <ellipse cx="58" cy="44" rx="15" ry="23" fill="#EA580C" />
      <ellipse cx="40" cy="45" rx="19" ry="25" fill="#F97316" />
      {/* Glowing Jack-o'-lantern eyes & grin */}
      <polygon points="27,36 35,39 29,43" fill="#FEF08A" />
      <polygon points="53,36 45,39 51,43" fill="#FEF08A" />
      <polygon points="40,44 37,48 43,48" fill="#FEF08A" />
      <path
        d="M26 53 Q33 61 40 56 Q47 61 54 53 Q47 57 40 53 Q33 57 26 53 Z"
        fill="#FEF08A"
      />
    </svg>
  );
}

function RedEnvelopeSvg({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 56 80"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Hanging string */}
      <line x1="28" y1="0" x2="28" y2="12" stroke="#FCD34D" strokeWidth="2" />
      {/* Envelope body */}
      <rect
        x="6"
        y="12"
        width="44"
        height="58"
        rx="8"
        fill="#DC2626"
        stroke="#FCD34D"
        strokeWidth="2"
      />
      {/* Top flap */}
      <path
        d="M6 20 Q28 36 50 20"
        stroke="#FCD34D"
        strokeWidth="2"
        fill="#B91C1C"
      />
      {/* Gold coin emblem */}
      <circle cx="28" cy="44" r="12" fill="#FBBF24" stroke="#FEF08A" strokeWidth="1.5" />
      <text
        x="28"
        y="48"
        textAnchor="middle"
        fontSize="10"
        fontWeight="800"
        fill="#991B1B"
      >
        {label}
      </text>
      {/* Tassel */}
      <line x1="28" y1="70" x2="28" y2="79" stroke="#FBBF24" strokeWidth="2.5" />
    </svg>
  );
}

function LionDanceSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 110 106"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Fluffy yellow/gold mane */}
      <circle cx="26" cy="40" r="14" fill="#FACC15" />
      <circle cx="84" cy="40" r="14" fill="#FACC15" />
      <circle cx="22" cy="62" r="13" fill="#FDE047" />
      <circle cx="88" cy="62" r="13" fill="#FDE047" />
      <circle cx="55" cy="24" r="16" fill="#FACC15" />
      {/* Ears */}
      <ellipse cx="26" cy="24" rx="10" ry="12" fill="#DC2626" stroke="#FDE047" strokeWidth="3" />
      <ellipse cx="84" cy="24" rx="10" ry="12" fill="#DC2626" stroke="#FDE047" strokeWidth="3" />
      {/* Head dome */}
      <rect
        x="23"
        y="24"
        width="64"
        height="58"
        rx="26"
        fill="#DC2626"
        stroke="#FDE047"
        strokeWidth="3"
      />
      {/* Forehead horn & mirror */}
      <circle cx="55" cy="34" r="7" fill="#FEF08A" stroke="#F59E0B" strokeWidth="2" />
      {/* Big expressive eyes */}
      <circle cx="39" cy="50" r="9.5" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="2" />
      <circle cx="71" cy="50" r="9.5" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="2" />
      <circle cx="40" cy="50" r="4.5" fill="#1E1B4B" />
      <circle cx="70" cy="50" r="4.5" fill="#1E1B4B" />
      <circle cx="42" cy="48" r="1.6" fill="#FFFFFF" />
      <circle cx="72" cy="48" r="1.6" fill="#FFFFFF" />
      {/* Nose */}
      <ellipse cx="55" cy="60" rx="8" ry="5.5" fill="#16A34A" stroke="#FDE047" strokeWidth="1.5" />
      {/* Happy mouth & golden beard */}
      <path
        d="M36 69 Q55 82 74 69"
        stroke="#FEF08A"
        strokeWidth="4"
        strokeLinecap="round"
        fill="#7F1D1D"
      />
      <path
        d="M32 82 Q55 96 78 82"
        stroke="#FACC15"
        strokeWidth="6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function BlossomBranchSvg({
  variant,
  className,
}: {
  variant: "mai" | "dao";
  className?: string;
}) {
  const petal = variant === "mai" ? "#FACC15" : "#F472B6";
  const center = variant === "mai" ? "#EA580C" : "#BE185D";
  const buds = [
    { x: 26, y: 26, r: 9 },
    { x: 56, y: 42, r: 10 },
    { x: 34, y: 68, r: 8.5 },
    { x: 70, y: 84, r: 9.5 },
    { x: 42, y: 112, r: 8 },
  ];

  return (
    <svg
      viewBox="0 0 96 140"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Branch */}
      <path
        d="M4 6 Q40 42 54 78 Q66 106 40 132"
        stroke="#78350F"
        strokeWidth="4.5"
        strokeLinecap="round"
      />
      <path
        d="M36 42 Q64 40 82 28"
        stroke="#78350F"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Blossoms */}
      {buds.map((b, idx) => (
        <g key={idx} transform={`translate(${b.x}, ${b.y})`}>
          {[0, 72, 144, 216, 288].map((deg) => (
            <ellipse
              key={deg}
              cx="0"
              cy={-b.r * 0.65}
              rx={b.r * 0.48}
              ry={b.r * 0.65}
              fill={petal}
              transform={`rotate(${deg})`}
            />
          ))}
          <circle cx="0" cy="0" r={b.r * 0.28} fill={center} />
        </g>
      ))}
    </svg>
  );
}

function HangingLanternSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 108"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <line x1="32" y1="0" x2="32" y2="18" stroke="#FCD34D" strokeWidth="2.5" />
      <rect x="22" y="16" width="20" height="7" rx="3" fill="#F59E0B" />
      {/* Lantern body */}
      <ellipse
        cx="32"
        cy="49"
        rx="24"
        ry="28"
        fill="url(#lanternGlow)"
        stroke="#FCD34D"
        strokeWidth="2"
      />
      <ellipse cx="32" cy="49" rx="12" ry="27" stroke="#FDE047" strokeWidth="1.2" opacity="0.7" />
      <rect x="22" y="75" width="20" height="7" rx="3" fill="#F59E0B" />
      {/* Tassels */}
      <line x1="28" y1="82" x2="26" y2="103" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="32" y1="82" x2="32" y2="106" stroke="#EF4444" strokeWidth="3" strokeLinecap="round" />
      <line x1="36" y1="82" x2="38" y2="103" stroke="#F59E0B" strokeWidth="2.5" strokeLinecap="round" />
      <defs>
        <radialGradient id="lanternGlow" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="55%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#DC2626" />
        </radialGradient>
      </defs>
    </svg>
  );
}

export function SeasonalDecorations({ themeId }: { themeId: SeasonalThemeId }) {
  if (themeId === "halloween") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
      >
        {/* Left-edge Pumpkins */}
        <PumpkinSvg className="float-bob absolute left-2 top-24 h-12 w-12 drop-shadow-[0_0_18px_rgba(249,115,22,0.55)] sm:left-4 sm:h-16 sm:w-16" />
        <PumpkinSvg className="float-bob-delayed absolute bottom-20 left-3 hidden h-14 w-14 drop-shadow-[0_0_18px_rgba(249,115,22,0.55)] md:block" />
        {/* Right-edge Pumpkins */}
        <PumpkinSvg className="float-bob-delayed absolute right-2 top-28 h-12 w-12 drop-shadow-[0_0_18px_rgba(249,115,22,0.55)] sm:right-4 sm:h-16 sm:w-16" />
        <PumpkinSvg className="float-bob absolute bottom-24 right-3 hidden h-14 w-14 drop-shadow-[0_0_18px_rgba(249,115,22,0.55)] md:block" />
      </div>
    );
  }

  if (themeId === "tet") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
      >
        {/* Left Edge: Hoa Mai branch + swinging Lì xì + animated Con Lân */}
        <BlossomBranchSvg
          variant="mai"
          className="seasonal-sway-slow absolute -left-2 top-16 h-28 w-20 opacity-90 drop-shadow-[0_0_14px_rgba(250,204,21,0.4)] sm:h-40 sm:w-28"
        />
        <RedEnvelopeSvg
          label="Tết"
          className="seasonal-sway absolute left-4 top-48 hidden h-16 w-12 drop-shadow-[0_8px_16px_rgba(220,38,38,0.45)] md:block"
        />
        <LionDanceSvg className="lion-dance-bob absolute bottom-16 left-2 h-16 w-16 drop-shadow-[0_10px_22px_rgba(220,38,38,0.5)] sm:bottom-16 sm:left-4 sm:h-24 sm:w-24" />

        {/* Right Edge: Hoa Đào branch + swinging Lì xì */}
        <BlossomBranchSvg
          variant="dao"
          className="seasonal-sway absolute -right-2 top-16 h-28 w-20 -scale-x-100 opacity-90 drop-shadow-[0_0_14px_rgba(244,114,182,0.4)] sm:h-40 sm:w-28"
        />
        <RedEnvelopeSvg
          label="Lộc"
          className="seasonal-sway-slow absolute right-4 top-52 hidden h-16 w-12 drop-shadow-[0_8px_16px_rgba(220,38,38,0.45)] md:block"
        />
      </div>
    );
  }

  if (themeId === "mid_autumn") {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
      >
        {/* Glowing Full Moon in top-right sky */}
        <div className="absolute right-4 top-20 sm:right-8 sm:top-20">
          <div className="relative h-16 w-16 rounded-full bg-gradient-to-br from-[#FEF9C3] via-[#FDE047] to-[#F59E0B] shadow-[0_0_55px_14px_rgba(253,224,71,0.35)] sm:h-24 sm:w-24">
            <span className="absolute left-3 top-4 h-3 w-3 rounded-full bg-amber-600/15 sm:left-5 sm:top-6 sm:h-4 sm:w-4" />
            <span className="absolute bottom-4 right-4 h-4 w-4 rounded-full bg-amber-600/15 sm:bottom-5 sm:right-5 sm:h-5 sm:w-5" />
          </div>
        </div>

        {/* Swinging Lanterns on top-left & right side */}
        <HangingLanternSvg className="seasonal-sway absolute left-2 top-16 h-24 w-14 drop-shadow-[0_0_20px_rgba(249,115,22,0.55)] sm:left-5 sm:h-32 sm:w-20" />
        <HangingLanternSvg className="seasonal-sway-slow absolute right-2 top-44 hidden h-28 w-16 drop-shadow-[0_0_20px_rgba(249,115,22,0.55)] md:block" />
      </div>
    );
  }

  return null;
}
