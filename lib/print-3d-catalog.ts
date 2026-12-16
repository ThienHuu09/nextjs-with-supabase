import type { Print3dMaterialId } from "./print-3d";

export type Model3dSource = "thingiverse" | "makerworld" | "studio";

export type Model3dCategory =
  | "dong-vat"
  | "do-choi"
  | "moc-khoa"
  | "nha-cua"
  | "hop-khay"
  | "ban-lam-viec"
  | "cay-canh"
  | "dung-cu"
  | "phu-kien"
  | "trang-tri";

export interface Catalog3dModel {
  id: string;
  title: string;
  englishQuery: string;
  description: string;
  source: Model3dSource;
  category: Model3dCategory;
  recommendedMaterial: Print3dMaterialId;
  estimatedWeightGrams: number;
  dimensionsMm: { x: number; y: number; z: number };
  popularity: number;
  likesCount: number;
  downloadsCount: number;
  authorName: string;
  imageUrl: string;
  accentGradient: string;
  emoji: string;
  externalUrl: string;
}

export const MODEL_3D_SOURCES: Array<{
  id: "all" | Model3dSource;
  label: string;
  dotColor?: string;
}> = [
  { id: "all", label: "Tất cả" },
  { id: "thingiverse", label: "Thingiverse", dotColor: "#38BDF8" },
  { id: "makerworld", label: "MakerWorld", dotColor: "#22C55E" },
  { id: "studio", label: "Của 3D&Slide Studio", dotColor: "#A99BFF" },
];

export const MODEL_3D_CATEGORIES: Array<{
  id: "all" | Model3dCategory;
  label: string;
}> = [
  { id: "all", label: "Tất cả chủ đề" },
  { id: "dong-vat", label: "Động vật" },
  { id: "do-choi", label: "Đồ chơi" },
  { id: "moc-khoa", label: "Móc khoá" },
  { id: "nha-cua", label: "Nhà cửa" },
  { id: "hop-khay", label: "Hộp & khay" },
  { id: "ban-lam-viec", label: "Bàn làm việc" },
  { id: "cay-canh", label: "Cây cảnh" },
  { id: "dung-cu", label: "Dụng cụ" },
  { id: "phu-kien", label: "Phụ kiện" },
  { id: "trang-tri", label: "Trang trí" },
];

const VI_TO_EN_MAP: Array<[RegExp, string]> = [
  [/rồng|rong/gi, "articulated dragon"],
  [/giá đỡ điện thoại|gia do dien thoai|đế điện thoại/gi, "phone stand"],
  [/lọ hoa|lo hoa|bình hoa/gi, "vase"],
  [/móc khoá|móc khóa|moc khoa/gi, "keychain"],
  [/chậu cây|chau cay|cây cảnh/gi, "planter pot"],
  [/hộp đựng|hop dung|khay/gi, "organizer box"],
  [/mèo|meo/gi, "cat"],
  [/chó|cho/gi, "dog"],
  [/bạch tuộc|bach tuoc/gi, "articulated octopus"],
  [/khủng long|khung long/gi, "dinosaur"],
  [/tai nghe|giá treo tai nghe/gi, "headphone stand"],
  [/bàn phím|keycap/gi, "keycap"],
  [/đèn|den ngu/gi, "lamp"],
  [/cờ lê|tua vít|dụng cụ/gi, "tool holder"],
  [/ốp điện thoại|op dien thoai/gi, "phone case"],
  [/đồ chơi|fidget/gi, "fidget toy"],
];

export function buildExternalSearchQuery(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "3d print";
  for (const [pattern, en] of VI_TO_EN_MAP) {
    if (pattern.test(trimmed)) return en;
  }
  return trimmed;
}

export function getMakerWorldSearchUrl(keyword: string): string {
  return `https://makerworld.com/en/search/models?keyword=${encodeURIComponent(
    buildExternalSearchQuery(keyword),
  )}`;
}

export function getThingiverseSearchUrl(keyword: string): string {
  return `https://www.thingiverse.com/search?q=${encodeURIComponent(
    buildExternalSearchQuery(keyword),
  )}&page=1&type=things`;
}

export const CATALOG_3D_MODELS: Catalog3dModel[] = [
  {
    id: "mw-crystal-dragon",
    title: "Rồng pha lê khớp chuyển động (Articulated Dragon)",
    englishQuery: "articulated crystal dragon",
    description:
      "Mẫu rồng in nguyên khối không cần lắp ráp, các đốt thân uốn lượn mềm mại, cực đẹp khi in PLA bóng hoặc đa màu.",
    source: "makerworld",
    category: "dong-vat",
    recommendedMaterial: "pla",
    estimatedWeightGrams: 85,
    dimensionsMm: { x: 220, y: 145, z: 42 },
    popularity: 99,
    likesCount: 14200,
    downloadsCount: 8940,
    authorName: "CinderWing3D",
    imageUrl: "/models-3d/crystal-dragon.jpg",
    accentGradient: "from-emerald-500/30 via-teal-500/20 to-indigo-500/30",
    emoji: "🐉",
    externalUrl:
      "https://makerworld.com/en/search/models?keyword=articulated%20crystal%20dragon",
  },
  {
    id: "tv-articulated-octopus",
    title: "Bạch tuộc Cute 8 xúc tu khớp động",
    englishQuery: "cute mini octopus",
    description:
      "Mẫu in 3D quốc dân trên Thingiverse, xúc tu lắc lư vui mắt, thích hợp để bàn học hoặc làm quà tặng.",
    source: "thingiverse",
    category: "dong-vat",
    recommendedMaterial: "pla",
    estimatedWeightGrams: 28,
    dimensionsMm: { x: 92, y: 92, z: 32 },
    popularity: 96,
    likesCount: 36400,
    downloadsCount: 21500,
    authorName: "McGybeer",
    imageUrl: "/models-3d/octopus.jpg",
    accentGradient: "from-sky-500/30 via-cyan-500/20 to-blue-500/30",
    emoji: "🐙",
    externalUrl:
      "https://www.thingiverse.com/search?q=cute+mini+octopus&type=things",
  },
  {
    id: "mw-foldable-phone-stand",
    title: "Giá đỡ điện thoại gập gọn bỏ túi",
    englishQuery: "foldable phone stand",
    description:
      "Gập phẳng mỏng chỉ 6mm, chỉnh được nhiều góc nghiêng, có rãnh luồn dây sạc tiện lợi cho bàn làm việc.",
    source: "makerworld",
    category: "ban-lam-viec",
    recommendedMaterial: "petg",
    estimatedWeightGrams: 32,
    dimensionsMm: { x: 110, y: 68, z: 12 },
    popularity: 95,
    likesCount: 9850,
    downloadsCount: 6120,
    authorName: "MakerLab",
    imageUrl: "/models-3d/phone-stand.jpg",
    accentGradient: "from-indigo-500/30 via-violet-500/20 to-purple-500/30",
    emoji: "📱",
    externalUrl:
      "https://makerworld.com/en/search/models?keyword=foldable%20phone%20stand",
  },
  {
    id: "mw-fidget-gear-cube",
    title: "Khối bánh răng Fidget xả stress xoay mượt",
    englishQuery: "gear fidget cube",
    description:
      "Đồ chơi fidget bánh răng in nguyên khối, xoay êm tay, rất thích hợp cho dân lập trình và sinh viên.",
    source: "makerworld",
    category: "do-choi",
    recommendedMaterial: "pla",
    estimatedWeightGrams: 38,
    dimensionsMm: { x: 52, y: 52, z: 52 },
    popularity: 92,
    likesCount: 7420,
    downloadsCount: 4310,
    authorName: "BIU3D",
    imageUrl: "/models-3d/gear-cube.jpg",
    accentGradient: "from-amber-500/30 via-orange-500/20 to-rose-500/30",
    emoji: "⚙️",
    externalUrl:
      "https://makerworld.com/en/search/models?keyword=gear%20fidget%20cube",
  },
  {
    id: "studio-custom-keychain",
    title: "Móc khoá khắc tên / logo nhóm 2 màu",
    englishQuery: "custom name keychain",
    description:
      "Mẫu móc khoá tối giản bo góc gọn gàng của 3D&Slide Studio, hỗ trợ in nổi chữ tên cá nhân hoặc CLB.",
    source: "studio",
    category: "moc-khoa",
    recommendedMaterial: "pla",
    estimatedWeightGrams: 12,
    dimensionsMm: { x: 65, y: 24, z: 4.5 },
    popularity: 94,
    likesCount: 640,
    downloadsCount: 410,
    authorName: "3D&Slide Studio",
    imageUrl: "/models-3d/custom-keychain.jpg",
    accentGradient: "from-violet-500/35 via-fuchsia-500/20 to-indigo-500/30",
    emoji: "🔑",
    externalUrl: "/in-3d?service=design_3d",
  },
  {
    id: "tv-spiral-vase",
    title: "Lọ hoa xoắn hình học (Geometric Spiral Vase)",
    englishQuery: "geometric spiral vase",
    description:
      "Lọ hoa phong cách tối giản Bắc Âu với các đường gân xoắn bắt sáng cực đẹp, trang trí phòng hoặc bàn học.",
    source: "thingiverse",
    category: "trang-tri",
    recommendedMaterial: "pla",
    estimatedWeightGrams: 72,
    dimensionsMm: { x: 105, y: 105, z: 185 },
    popularity: 90,
    likesCount: 18300,
    downloadsCount: 11200,
    authorName: "Clockspring",
    imageUrl: "/models-3d/spiral-vase.jpg",
    accentGradient: "from-pink-500/30 via-rose-500/20 to-amber-500/30",
    emoji: "🏺",
    externalUrl:
      "https://www.thingiverse.com/search?q=geometric+spiral+vase&type=things",
  },
  {
    id: "mw-gridfinity-tray",
    title: "Khay Gridfinity chia ngăn bàn làm việc",
    englishQuery: "gridfinity desk organizer",
    description:
      "Hệ khay mô-đun sắp xếp bút, USB, thẻ nhớ, ốc vít cực gọn gàng — chuẩn hệ sinh thái Gridfinity.",
    source: "makerworld",
    category: "hop-khay",
    recommendedMaterial: "petg",
    estimatedWeightGrams: 54,
    dimensionsMm: { x: 126, y: 84, z: 36 },
    popularity: 91,
    likesCount: 11600,
    downloadsCount: 7850,
    authorName: "ZackFreedman",
    imageUrl: "/models-3d/gridfinity-tray.jpg",
    accentGradient: "from-emerald-500/25 via-sky-500/20 to-indigo-500/30",
    emoji: "🗂️",
    externalUrl:
      "https://makerworld.com/en/search/models?keyword=gridfinity%20organizer",
  },
  {
    id: "tv-bulbasaur-planter",
    title: "Chậu trồng sen đá hình học Low-Poly",
    englishQuery: "low poly planter pot",
    description:
      "Chậu cây mini có lỗ thoát nước bên dưới, in PETG chịu ẩm tốt, thích hợp trồng xương rồng & sen đá để bàn.",
    source: "thingiverse",
    category: "cay-canh",
    recommendedMaterial: "petg",
    estimatedWeightGrams: 64,
    dimensionsMm: { x: 110, y: 95, z: 85 },
    popularity: 89,
    likesCount: 24700,
    downloadsCount: 14900,
    authorName: "cruzher",
    imageUrl: "/models-3d/planter-pot.jpg",
    accentGradient: "from-green-500/30 via-emerald-500/20 to-lime-500/25",
    emoji: "🪴",
    externalUrl:
      "https://www.thingiverse.com/search?q=low+poly+planter&type=things",
  },
  {
    id: "studio-robotics-bracket",
    title: "Gá cảm biến / Giá đỡ mạch Robotics STEM",
    englishQuery: "robotics sensor bracket",
    description:
      "Chi tiết gá cảm biến siêu âm, servo MG996R hoặc hộp bảo vệ pin/mạch cho đội thi Robotics & đồ án kỹ thuật.",
    source: "studio",
    category: "dung-cu",
    recommendedMaterial: "abs",
    estimatedWeightGrams: 35,
    dimensionsMm: { x: 85, y: 55, z: 28 },
    popularity: 87,
    likesCount: 480,
    downloadsCount: 315,
    authorName: "3D&Slide Studio",
    imageUrl: "/models-3d/robotics-bracket.jpg",
    accentGradient: "from-violet-500/30 via-indigo-500/25 to-sky-500/30",
    emoji: "🤖",
    externalUrl: "/in-3d?service=design_3d",
  },
  {
    id: "mw-moon-lamp-shade",
    title: "Đèn mặt trăng Lithophane 3D để bàn",
    englishQuery: "moon lamp 3d print",
    description:
      "Bề mặt địa hình mặt trăng chân thực, đặt lên đèn LED tạo ánh sáng ấm áp cực chill cho góc phòng.",
    source: "makerworld",
    category: "trang-tri",
    recommendedMaterial: "pla",
    estimatedWeightGrams: 110,
    dimensionsMm: { x: 140, y: 140, z: 140 },
    popularity: 93,
    likesCount: 16800,
    downloadsCount: 9420,
    authorName: "AHDesign",
    imageUrl: "/models-3d/moon-lamp.jpg",
    accentGradient: "from-amber-400/30 via-yellow-500/20 to-indigo-500/30",
    emoji: "🌕",
    externalUrl:
      "https://makerworld.com/en/search/models?keyword=moon%20lamp",
  },
  {
    id: "tv-headphone-hanger",
    title: "Giá treo tai nghe kẹp cạnh bàn chắc chắn",
    englishQuery: "under desk headphone hanger",
    description:
      "Kẹp cạnh bàn dày tới 35mm, chịu lực tốt, giải phóng diện tích mặt bàn cho góc học tập & gaming.",
    source: "thingiverse",
    category: "ban-lam-viec",
    recommendedMaterial: "petg",
    estimatedWeightGrams: 46,
    dimensionsMm: { x: 95, y: 45, z: 88 },
    popularity: 88,
    likesCount: 15200,
    downloadsCount: 9800,
    authorName: "Filboyt",
    imageUrl: "/models-3d/phone-stand.jpg",
    accentGradient: "from-blue-500/30 via-indigo-500/20 to-purple-500/30",
    emoji: "🎧",
    externalUrl:
      "https://www.thingiverse.com/search?q=under+desk+headphone+hanger&type=things",
  },
  {
    id: "mw-cable-clip-set",
    title: "Bộ 6 kẹp giữ dây sạc / cáp bàn học",
    englishQuery: "desk cable organizer clip",
    description:
      "Giữ gọn dây sạc Type-C, HDMI, dây chuột không bị rơi xuống gầm bàn. In TPU dẻo ôm khít dây không gây trầy.",
    source: "makerworld",
    category: "nha-cua",
    recommendedMaterial: "tpu",
    estimatedWeightGrams: 18,
    dimensionsMm: { x: 75, y: 22, z: 16 },
    popularity: 86,
    likesCount: 5400,
    downloadsCount: 3600,
    authorName: "Home-Admin",
    imageUrl: "/models-3d/gridfinity-tray.jpg",
    accentGradient: "from-cyan-500/30 via-blue-500/20 to-violet-500/25",
    emoji: "🔌",
    externalUrl:
      "https://makerworld.com/en/search/models?keyword=desk%20cable%20clip",
  },
  {
    id: "mw-airpods-tpu-case",
    title: "Ốp bảo vệ chống sốc in nhựa dẻo TPU",
    englishQuery: "tpu protective case",
    description:
      "In bằng nhựa TPU đàn hồi như cao su, bảo vệ tai nghe / remote / chìa khoá xe chống va đập.",
    source: "makerworld",
    category: "phu-kien",
    recommendedMaterial: "tpu",
    estimatedWeightGrams: 22,
    dimensionsMm: { x: 64, y: 50, z: 26 },
    popularity: 85,
    likesCount: 3890,
    downloadsCount: 2450,
    authorName: "Ligurio",
    imageUrl: "/models-3d/custom-keychain.jpg",
    accentGradient: "from-fuchsia-500/30 via-purple-500/20 to-indigo-500/30",
    emoji: "🛡️",
    externalUrl:
      "https://makerworld.com/en/search/models?keyword=tpu%20protective%20case",
  },
  {
    id: "tv-screwdriver-rack",
    title: "Giá đỡ tua vít & kìm sửa chữa đa năng",
    englishQuery: "screwdriver holder rack",
    description:
      "Đựng gọn bộ tua vít, nhíp, thước kẹp cho góc làm mạch và sửa chữa kỹ thuật.",
    source: "thingiverse",
    category: "dung-cu",
    recommendedMaterial: "petg",
    estimatedWeightGrams: 68,
    dimensionsMm: { x: 160, y: 72, z: 65 },
    popularity: 83,
    likesCount: 12100,
    downloadsCount: 7300,
    authorName: "droftarts",
    imageUrl: "/models-3d/robotics-bracket.jpg",
    accentGradient: "from-orange-500/30 via-amber-500/20 to-slate-500/30",
    emoji: "🔧",
    externalUrl:
      "https://www.thingiverse.com/search?q=screwdriver+holder&type=things",
  },
];
