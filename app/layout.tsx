import type { Metadata } from "next";
import { Be_Vietnam_Pro, Bricolage_Grotesque } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { CartDrawer } from "@/components/site/CartDrawer";
import { CartProvider } from "@/components/site/CartProvider";
import { FloatingChatButton } from "@/components/site/FloatingChatButton";
import { SeasonalEffects } from "@/components/site/SeasonalEffects";
import "./globals.css";

const defaultUrl = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(defaultUrl),
  title: "Slide & Design Studio | Làm slide gọn gàng, đẹp mắt, giao đúng hẹn",
  description:
    "Dịch vụ thiết kế slide thuyết trình, poster và bản vẽ CAD 3D chuyên nghiệp từ nhóm 3 học sinh AI & Robotics. Bảo hành chỉnh sửa 24h.",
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
