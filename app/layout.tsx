import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, Bricolage_Grotesque } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { CartDrawer } from "@/components/site/CartDrawer";
import { CartProvider } from "@/components/site/CartProvider";
import { FloatingChatButton } from "@/components/site/FloatingChatButton";
import { SeasonalEffects } from "@/components/site/SeasonalEffects";
import "./globals.css";

const defaultUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "https://3dslidestudio.vercel.app");

export const viewport: Viewport = {
  themeColor: "#07061A",
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(defaultUrl),
  title: {
    default: "3D&Slide Studio | Làm slide gọn gàng, đẹp mắt, giao đúng hẹn",
    template: "%s | 3D&Slide Studio",
  },
  description:
    "Dịch vụ thiết kế slide thuyết trình (từ 30K), poster và dựng bản vẽ CAD 3D chuyên nghiệp. Thanh toán QR SePay nhanh chóng, bảo hành chỉnh sửa miễn phí 24h.",
  keywords: [
    "làm slide thuê",
    "thiết kế slide đẹp",
    "thiết kế poster",
    "vẽ CAD 3D",
    "3D&Slide Studio",
    "slide sinh viên",
  ],
  openGraph: {
    type: "website",
    locale: "vi_VN",
    url: defaultUrl,
    siteName: "3D&Slide Studio",
    title: "3D&Slide Studio | Làm slide gọn gàng, đẹp mắt, giao đúng hẹn",
    description:
      "Thiết kế Slide thuyết trình từ 30.000đ, Poster & Bản vẽ CAD 3D. Đặt hàng nhanh, thanh toán QR SePay, bảo hành chỉnh sửa 24h.",
  },
  twitter: {
    card: "summary_large_image",
    title: "3D&Slide Studio | Làm slide gọn gàng, đẹp mắt, giao đúng hẹn",
    description:
      "Thiết kế Slide thuyết trình từ 30.000đ, Poster & Bản vẽ CAD 3D. Bảo hành chỉnh sửa 24h.",
  },
  robots: {
    index: true,
    follow: true,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "3D&Slide",
  },
};

const beVietnamPro = Be_Vietnam_Pro({
  variable: "--font-body",
  display: "swap",
  weight: ["400", "500", "600", "700"],
  subsets: ["latin", "vietnamese"],
});

const bricolageGrotesque = Bricolage_Grotesque({
  variable: "--font-display",
  display: "swap",
  weight: ["500", "600", "700", "800"],
  subsets: ["latin", "vietnamese"],
});

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body
        className={`${beVietnamPro.variable} ${bricolageGrotesque.variable} font-sans antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
        >
          <CartProvider>
            <SeasonalEffects />
            {children}
            <CartDrawer />
            <FloatingChatButton />
          </CartProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
