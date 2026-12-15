import { Suspense } from "react";
import { FaqSection } from "@/components/site/FaqSection";
import { Footer } from "@/components/site/Footer";
import { HeroSection } from "@/components/site/HeroSection";
import { HomeContent } from "@/components/site/HomeContent";
import { HomeSkeleton } from "@/components/site/HomeSkeleton";
import { MembersSection } from "@/components/site/MembersSection";
import { Navbar } from "@/components/site/Navbar";
import { ServicesAndRequestClient } from "@/components/site/ServicesAndRequestClient";
import { SlideShowcaseSection } from "@/components/site/SlideShowcaseSection";
import { PREVIEW_MEMBERS, PREVIEW_SERVICES } from "@/lib/preview-data";
import { hasEnvVars } from "@/lib/utils";

export default function Home() {
  return (
    <div className="min-h-screen overflow-x-clip bg-[var(--brand-bg)] text-[var(--brand-tx)]">
      <Navbar />

      <main>
        <HeroSection />

        {!hasEnvVars ? (
          <>
            <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
              <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 py-3 text-center text-xs text-amber-100 sm:text-sm">
                Đang chạy ở <strong>chế độ xem thử cục bộ</strong> (chưa điền key
                Supabase trong <code>.env.local</code>). Khi cấu hình Supabase,
                trang sẽ tự động tải dữ liệu thật.
              </div>
            </div>
            <MembersSection members={PREVIEW_MEMBERS} />
            <SlideShowcaseSection />
            <ServicesAndRequestClient services={PREVIEW_SERVICES} />
            <FaqSection />
          </>
        ) : (
          <Suspense fallback={<HomeSkeleton />}>
            <HomeContent />
          </Suspense>
        )}
      </main>

      <Footer />
    </div>
  );
}
