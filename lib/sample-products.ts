export type SampleCategoryId =
  | "sinh-vien"
  | "pho-sang"
  | "rmit"
  | "poster"
  | "cad-3d";

export interface SampleCategory {
  id: SampleCategoryId;
  label: string;
  priceTag: string;
}

export interface SampleProduct {
  id: string;
  category: SampleCategoryId;
  title: string;
  topic: string;
  description: string;
  format: string;
  /** Dán link Canva / HTML / Onshape / Google Drive vào đây */
  sampleUrl: string | null;
}

export const SAMPLE_CATEGORIES: SampleCategory[] = [
  { id: "sinh-vien", label: "Gói Sinh viên", priceTag: "30.000đ" },
  { id: "pho-sang", label: "Gói Phở sáng", priceTag: "50.000đ" },
  { id: "rmit", label: "Gói Sinh viên RMIT", priceTag: "100.000đ" },
  { id: "poster", label: "Poster", priceTag: "Báo giá" },
  { id: "cad-3d", label: "Bản vẽ CAD 3D", priceTag: "Báo giá" },
];

/**
 * Danh sách sản phẩm mẫu (1 mẫu đại diện cho mỗi gói).
 * Để gắn link thật: thay `sampleUrl: null` thành link Canva / link slide HTML / link Onshape.
 */
export const SAMPLE_PRODUCTS: SampleProduct[] = [
  {
    id: "sv-1",
    category: "sinh-vien",
    title: "Slide Canva Cơ bản",
    topic: "Canva • Cơ bản",
    description:
      "Thiết kế trên Canva gọn gàng, đầy đủ nội dung yêu cầu, màu sắc hài hòa cơ bản và ít hiệu ứng.",
    format: "Canva • Dễ chỉnh sửa",
    sampleUrl: null,
  },
  {
    id: "ps-1",
    category: "pho-sang",
    title: "Slide Trọn gói Nội dung & Thiết kế",
    topic: "Nội dung + Thiết kế",
    description:
      "Tự tổng hợp nội dung từ đề tài kèm bố cục đẹp mắt, hình minh họa và biểu đồ đồng bộ.",
    format: "Canva / PowerPoint (.pptx)",
    sampleUrl: null,
  },
  {
    id: "rmit-1",
    category: "rmit",
    title: "Slide HTML Tương tác Đẳng cấp",
    topic: "VIP Pro • Web HTML",
    description:
      "Slide xây dựng trực tiếp bằng HTML/CSS/JS tương tác cao cấp, hiệu ứng mượt như web app, trình chiếu cực ấn tượng.",
    format: "Link Slide HTML tương tác",
    sampleUrl: null,
  },
  {
    id: "poster-1",
    category: "poster",
    title: "Poster Truyền thông & Sự kiện",
    topic: "Poster thiết kế",
    description:
      "Thiết kế theo phong cách yêu cầu, sẵn file ảnh sắc nét để đăng mạng xã hội hoặc in ấn.",
    format: "PNG / PDF in ấn",
    sampleUrl: null,
  },
  {
    id: "cad-1",
    category: "cad-3d",
    title: "Mô hình CAD 3D trên Onshape",
    topic: "Onshape 3D",
    description:
      "Dựng chi tiết lắp ráp 3D chuẩn kích thước trên Onshape — bấm link xem xoay trực tiếp mô hình 3D trên trình duyệt.",
    format: "Link Onshape • Xuất STEP / STL",
    sampleUrl: null,
  },
];
