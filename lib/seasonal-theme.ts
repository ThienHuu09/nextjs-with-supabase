export type SeasonalThemeId =
  | "tet"
  | "mid_autumn"
  | "halloween"
  | "christmas"
  | "winter"
  | "autumn"
  | "spring"
  | "summer";

export interface SeasonalThemeInfo {
  id: SeasonalThemeId;
  label: string;
  badge: string;
}

// Accurate Vietnam Lunar New Year (Mùng 1 Tết) Gregorian dates (YYYY-MM-DD)
const TET_DATES: Record<number, [number, number]> = {
  2025: [1, 29],
  2026: [2, 17],
  2027: [2, 6],
  2028: [1, 26],
  2029: [2, 13],
  2030: [2, 3],
  2031: [1, 23],
  2032: [2, 11],
};

// Accurate Vietnam Mid-Autumn Festival (Rằm tháng 8 Âm lịch) Gregorian dates
const MID_AUTUMN_DATES: Record<number, [number, number]> = {
  2025: [10, 6],
  2026: [9, 25],
  2027: [9, 15],
  2028: [10, 3],
  2029: [9, 22],
  2030: [9, 12],
  2031: [10, 1],
  2032: [9, 19],
};

function getVietnamDateParts(date: Date): {
  year: number;
  month: number;
  day: number;
} {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = Number(parts.find((p) => p.type === "year")?.value ?? date.getFullYear());
  const month = Number(parts.find((p) => p.type === "month")?.value ?? date.getMonth() + 1);
  const day = Number(parts.find((p) => p.type === "day")?.value ?? date.getDate());
  return { year, month, day };
}

function dayDiff(
  a: { year: number; month: number; day: number },
  b: { year: number; month: number; day: number },
): number {
  const utcA = Date.UTC(a.year, a.month - 1, a.day);
  const utcB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((utcA - utcB) / (24 * 60 * 60 * 1000));
}

export function detectSeasonalTheme(now: Date = new Date()): SeasonalThemeInfo {
  const vn = getVietnamDateParts(now);

  // 1. Tết Nguyên Đán (check current year and next year for late-Jan Tết)
  for (const y of [vn.year, vn.year + 1]) {
    const tet = TET_DATES[y];
    if (tet) {
      const diff = dayDiff(vn, { year: y, month: tet[0], day: tet[1] });
      if (diff >= -10 && diff <= 10) {
        return { id: "tet", label: "Tết Nguyên Đán", badge: "Tết" };
      }
    }
  }

  // 2. Trung Thu (7 days before to 3 days after Rằm tháng 8)
  const midAutumn = MID_AUTUMN_DATES[vn.year];
  if (midAutumn) {
    const diff = dayDiff(vn, {
      year: vn.year,
      month: midAutumn[0],
      day: midAutumn[1],
    });
    if (diff >= -7 && diff <= 3) {
      return { id: "mid_autumn", label: "Trung Thu", badge: "Trung Thu" };
    }
  }

  // 3. Halloween (Oct 20 – Nov 2)
  if (
    (vn.month === 10 && vn.day >= 20) ||
    (vn.month === 11 && vn.day <= 2)
  ) {
    return { id: "halloween", label: "Halloween", badge: "Halloween" };
  }

  // 4. Giáng Sinh (Dec 15 – Dec 28)
  if (vn.month === 12 && vn.day >= 15 && vn.day <= 28) {
    return { id: "christmas", label: "Giáng Sinh", badge: "Noel" };
  }

  // 5. Regular 4 Seasons
  if (vn.month === 12 || vn.month === 1 || vn.month === 2) {
    return { id: "winter", label: "Mùa Đông", badge: "Đông" };
  }
  if (vn.month >= 9 && vn.month <= 11) {
    return { id: "autumn", label: "Mùa Thu", badge: "Thu" };
  }
  if (vn.month >= 3 && vn.month <= 5) {
    return { id: "spring", label: "Mùa Xuân", badge: "Xuân" };
  }
  return { id: "summer", label: "Mùa Hè", badge: "Hè" };
}
