import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "3D&Slide Studio",
    short_name: "3D&Slide",
    description:
      "Ứng dụng quản trị đơn hàng, báo giá & thông báo đẩy của 3D&Slide Studio.",
    start_url: "/admin",
    scope: "/",
    display: "standalone",
    background_color: "#07061A",
    theme_color: "#07061A",
    orientation: "portrait-primary",
    icons: [
      {
        src: "/api/pwa-icon/192",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/api/pwa-icon/512",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
