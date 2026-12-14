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
  /** Dán link Canva / Google Slides / Google Drive / Behance vào đây */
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
 * Danh sách sản phẩm mẫu theo từng gói.
 * Để gắn link thật: chỉ cần thay `sampleUrl: null` thành link Canva / Google Slides / Google Drive.
 */
export const SAMPLE_PRODUCTS: SampleProduct[] = [
  // Gói Sinh viên
  {
    id: "sv-1",
    category: "sinh-vien",
    title: "Slide Thuyết trình Lịch sử & Xã hội",
    topic: "Bài thuyết trình lớp",
    description:
      "Bố cục gọn gàng, căn lề đồng bộ, chuyển đoạn văn dài thành ý chính dễ đọc từ cuối lớp.",
    format: "PowerPoint (.pptx) • 12 slide",
    sampleUrl: null,
  },
  {
    id: "sv-2",
    category: "sinh-vien",
    title: "Slide Báo cáo Khoa học Tự nhiên",
    topic: "Vật lý / Sinh học",
    description:
      "Tông màu sáng sạch, bảng số liệu rõ ràng, nổi bật công thức và kết luận thí nghiệm.",
    format: "PowerPoint (.pptx) • 15 slide",
    sampleUrl: null,
  },

  // Gói Phở sáng
  {
    id: "ps-1",
    category: "pho-sang",
    title: "Slide Dự án Công nghệ AI & Robotics",
    topic: "Nội dung + Thiết kế",
    description:
      "Lên dàn ý từ A–Z kèm sơ đồ khối, biểu đồ so sánh hiệu năng và hình minh họa đồng bộ.",
    format: "PowerPoint / Canva • 18 slide",
    sampleUrl: null,
  },
  {
    id: "ps-2",
    category: "pho-sang",
    title: "Slide Kế hoạch Marketing & Truyền thông",
    topic: "Kinh tế / Truyền thông",
    description:
      "Cấu trúc kể chuyện mạch lạc, timeline chiến dịch trực quan và slide tổng kết KPI sắc nét.",
    format: "Canva / .pptx • 16 slide",
    sampleUrl: null,
  },

  // Gói Sinh viên RMIT
  {
    id: "rmit-1",
    category: "rmit",
    title: "Pitch Deck Cuộc thi Quốc gia & Quốc tế",
    topic: "Chuẩn Pitch Deck",
    description:
      "Phong cách Bento hiện đại, trực quan hóa dữ liệu chuyên sâu, hiệu ứng Morph chuyển cảnh mượt mà.",
    format: "PowerPoint (.pptx) • 20 slide",
    sampleUrl: null,
  },
  {
    id: "rmit-2",
    category: "rmit",
    title: "Slide Bảo vệ Đề tài Nghiên cứu Song ngữ",
    topic: "Học thuật cao cấp",
    description:
      "Thiết kế tối giản chuẩn hội nghị học thuật, tối ưu ấn tượng trước hội đồng ban giám khảo.",
    format: "PowerPoint (.pptx) • 22 slide",
    sampleUrl: null,
  },

  // Poster
  {
    id: "poster-1",
    category: "poster",
    title: "Poster Sự kiện CLB & Truyền thông Trường học",
    topic: "Sự kiện / Workshop",
    description:
      "Bố cục thu hút ánh nhìn trên Facebook/Instagram, sẵn bản in A3/A2 sắc nét.",
    format: "PNG / PDF in ấn",
    sampleUrl: null,
  },
  {
    id: "poster-2",
    category: "poster",
    title: "Poster Giới thiệu Sản phẩm & Dịch vụ",
    topic: "Quảng bá sản phẩm",
    description:
      "Nhấn mạnh điểm nổi bật và bảng giá dễ đọc trên điện thoại lẫn màn hình lớn.",
    format: "PNG / Canva",
    sampleUrl: null,
  },

  // Bản vẽ CAD 3D
  {
    id: "cad-1",
    category: "cad-3d",
    title: "Mô hình Khung Robot Mecanum 3D",
    topic: "Robotics / Cơ khí",
    description:
      "Dựng chi tiết lắp ráp chuẩn kích thước thực tế, xuất file STL in 3D và bản vẽ kỹ thuật.",
    format: "STEP / STL / Render",
    sampleUrl: null,
  },
  {
    id: "cad-2",
    category: "cad-3d",
    title: "Vỏ hộp Cảm biến & Chi tiết In 3D",
    topic: "Kỹ thuật / STEM",
    description:
      "Thiết kế vỏ bảo vệ vừa khít mạch điện tử, tối ưu độ dày thành để in 3D bền đẹp.",
    format: "STL / STEP",
    sampleUrl: null,
  },
];
