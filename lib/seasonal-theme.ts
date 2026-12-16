export type SeasonalThemeId =
  | "tet"
  | "mid_autumn"
  | "halloween"
  | "christmas"
  | "vn_holiday"
  | "winter"
  | "autumn"
  | "spring"
  | "summer";

export type WeatherThemeSetting = "auto" | "off" | SeasonalThemeId;

export interface SeasonalThemeInfo {
  id: SeasonalThemeId;
  label: string;
  badge: string;
}

export const WEATHER_THEME_OPTIONS: Array<{
  id: WeatherThemeSetting;
  label: string;
  badge: string;
  description: string;
}> = [
  {
    id: "auto",
    label: "Tự động theo lịch",
    badge: "Tự động",
    description: "Tự đổi theo mùa & ngày lễ Việt Nam",
  },
  {
    id: "tet",
    label: "Tết Nguyên Đán",
    badge: "Tết",
    description: "Con Lân, lì xì, hoa mai & hoa đào hai bên viền",
  },
  {
    id: "mid_autumn",
    label: "Trung Thu",
    badge: "Trung Thu",
    description: "Mặt trăng tròn, đèn lồng & hoa đăng bay",
  },
  {
    id: "halloween",
    label: "Halloween",
    badge: "Halloween",
    description: "Bí ngô quanh viền & kẹo rơi hai bên lề",
  },
  {
    id: "christmas",
    label: "Giáng Sinh",
    badge: "Noel",
    description: "Tuyết đọng đáy màn hình & sao blizzard lễ hội",
  },
  {
    id: "vn_holiday",
    label: "Ngày lễ lớn VN",
    badge: "Việt Nam",
    description: "Lá cờ đỏ sao vàng bay phấp phới (30/4, 2/9, 10/3...)",
  },
  {
    id: "winter",
    label: "Mùa Đông",
    badge: "Đông",
    description: "Tuyết rơi đọng đáy màn hình & sao blizzard",
  },
  {
    id: "autumn",
    label: "Mùa Thu",
    badge: "Thu",
    description: "Lá thu vàng cam rơi nhẹ theo gió",
  },
  {
    id: "spring",
    label: "Mùa Xuân",
    badge: "Xuân",
    description: "Cánh hoa xuân bay dịu nhẹ",
  },
  {
    id: "summer",
    label: "Mùa Hè",
    badge: "Hè",
    description: "Đom đóm ánh vàng lung linh",
  },
  {
    id: "off",
    label: "Tắt hiệu ứng",
    badge: "Tắt",
    description: "Tắt toàn bộ hiệu ứng thời tiết cho khách",
  },
];

const THEME_META: Record<SeasonalThemeId, SeasonalThemeInfo> = {
  tet: { id: "tet", label: "Tết Nguyên Đán", badge: "Tết" },
  mid_autumn: { id: "mid_autumn", label: "Trung Thu", badge: "Trung Thu" },
  halloween: { id: "halloween", label: "Halloween", badge: "Halloween" },
  christmas: { id: "christmas", label: "Giáng Sinh", badge: "Noel" },
  vn_holiday: { id: "vn_holiday", label: "Ngày lễ lớn Việt Nam", badge: "Việt Nam" },
  winter: { id: "winter", label: "Mùa Đông", badge: "Đông" },
  autumn: { id: "autumn", label: "Mùa Thu", badge: "Thu" },
  spring: { id: "spring", label: "Mùa Xuân", badge: "Xuân" },
  summer: { id: "summer", label: "Mùa Hè", badge: "Hè" },
};

export function isValidWeatherThemeSetting(
  value: unknown,
): value is WeatherThemeSetting {
  return (
    typeof value === "string" &&
    WEATHER_THEME_OPTIONS.some((opt) => opt.id === value)
  );
}

export function getSeasonalThemeInfo(id: SeasonalThemeId): SeasonalThemeInfo {
  return THEME_META[id];
}

// Accurate Vietnam Lunar New Year (Mùng 1 Tết) Gregorian dates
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

// Accurate Vietnam Hung Kings' Commemoration Day (10/3 Âm lịch) Gregorian dates
const HUNG_KINGS_DATES: Record<number, [number, number]> = {
  2025: [4, 7],
  2026: [4, 26],
  2027: [4, 16],
  2028: [4, 4],
  2029: [4, 23],
  2030: [4, 12],
  2031: [4, 1],
  2032: [4, 19],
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

  const year = Number(
    parts.find((p) => p.type === "year")?.value ?? date.getFullYear(),
  );
  const month = Number(
    parts.find((p) => p.type === "month")?.value ?? date.getMonth() + 1,
  );
  const day = Number(
    parts.find((p) => p.type === "day")?.value ?? date.getDate(),
  );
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

  // 1. Tết Nguyên Đán (±10 ngày quanh Mùng 1)
  for (const y of [vn.year, vn.year + 1]) {
    const tet = TET_DATES[y];
    if (tet) {
      const diff = dayDiff(vn, { year: y, month: tet[0], day: tet[1] });
      if (diff >= -10 && diff <= 10) {
        return THEME_META.tet;
      }
    }
  }

  // 2. Các ngày kỷ niệm lễ lớn của Việt Nam
  // - 30/4 Giải phóng miền Nam & 1/5 Quốc tế Lao động (28/4 – 2/5)
  // - 7/5 Chiến thắng Điện Biên Phủ (6/5 – 8/5)
  // - 19/5 Ngày sinh Chủ tịch Hồ Chí Minh (18/5 – 20/5)
  // - 2/9 Quốc khánh Việt Nam (30/8 – 4/9)
  // - 10/3 Âm lịch Giỗ Tổ Hùng Vương (±1 ngày)
  if (
    (vn.month === 4 && vn.day >= 28) ||
    (vn.month === 5 && vn.day <= 2) ||
    (vn.month === 5 && vn.day >= 6 && vn.day <= 8) ||
    (vn.month === 5 && vn.day >= 18 && vn.day <= 20) ||
    (vn.month === 8 && vn.day >= 30) ||
    (vn.month === 9 && vn.day <= 4)
  ) {
    return THEME_META.vn_holiday;
  }

  const hungKings = HUNG_KINGS_DATES[vn.year];
  if (hungKings) {
    const diff = dayDiff(vn, {
      year: vn.year,
      month: hungKings[0],
      day: hungKings[1],
    });
    if (diff >= -1 && diff <= 1) {
      return THEME_META.vn_holiday;
    }
  }

  // 3. Trung Thu (7 ngày trước tới 3 ngày sau Rằm tháng 8)
  const midAutumn = MID_AUTUMN_DATES[vn.year];
  if (midAutumn) {
    const diff = dayDiff(vn, {
      year: vn.year,
      month: midAutumn[0],
      day: midAutumn[1],
    });
    if (diff >= -7 && diff <= 3) {
      return THEME_META.mid_autumn;
    }
  }

  // 4. Halloween (20/10 – 2/11)
  if (
    (vn.month === 10 && vn.day >= 20) ||
    (vn.month === 11 && vn.day <= 2)
  ) {
    return THEME_META.halloween;
  }

  // 5. Giáng Sinh (15/12 – 28/12)
  if (vn.month === 12 && vn.day >= 15 && vn.day <= 28) {
    return THEME_META.christmas;
  }

  // 6. 4 Mùa trong năm
  if (vn.month === 12 || vn.month === 1 || vn.month === 2) {
    return THEME_META.winter;
  }
  if (vn.month >= 9 && vn.month <= 11) {
    return THEME_META.autumn;
  }
  if (vn.month >= 3 && vn.month <= 5) {
    return THEME_META.spring;
  }
  return THEME_META.summer;
}
