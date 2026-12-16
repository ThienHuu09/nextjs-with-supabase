import { Suspense } from "react";
import { Footer } from "@/components/site/Footer";
import { HeroSection } from "@/components/site/HeroSection";
import { HomeContent } from "@/components/site/HomeContent";
import { HomeSkeleton } from "@/components/site/HomeSkeleton";
import {
  AdminMaintenanceBanner,
  MaintenanceScreen,
} from "@/components/site/MaintenanceScreen";
import { MembersSection } from "@/components/site/MembersSection";
import { Navbar } from "@/components/site/Navbar";
import { ServicesAndRequestClient } from "@/components/site/ServicesAndRequestClient";
import { SlideShowcaseSection } from "@/components/site/SlideShowcaseSection";
import { isAdminEmail } from "@/lib/admin-auth";
import { getMaintenanceStatus } from "@/lib/maintenance";
import { PREVIEW_MEMBERS, PREVIEW_SERVICES } from "@/lib/preview-data";
import { createClient } from "@/lib/supabase/server";
import { hasEnvVars } from "@/lib/utils";

async function HomePageGate() {
  const [maintenance, supabase] = await Promise.all([
    getMaintenanceStatus(),
    createClient(),
  ]);

  if (maintenance.maintenanceMode) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!isAdminEmail(user?.email)) {
      return <MaintenanceScreen message={maintenance.maintenanceMessage} />;
    }

    return (
      <div className="min-h-screen overflow-x-clip bg-[var(--brand-bg)] text-[var(--brand-tx)]">
        <Navbar />
        <main>
          <HeroSection />
          <HomeContent />
        </main>
        <Footer />
        <AdminMaintenanceBanner />
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[var(--brand-bg)] text-[var(--brand-tx)]">
      <Navbar />
      <main>
        <HeroSection />
        <HomeContent />
      </main>
      <Footer />
    </div>
  );
}

export default function Home() {
  if (!hasEnvVars) {
    return (
      <div className="min-h-screen overflow-x-clip bg-[var(--brand-bg)] text-[var(--brand-tx)]">
        <Navbar />
        <main>
          <HeroSection />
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
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="min-h-screen overflow-x-clip bg-[var(--brand-bg)] text-[var(--brand-tx)]">
          <Navbar />
          <main>
            <HeroSection />
            <HomeSkeleton />
          </main>
          <Footer />
        </div>
      }
    >
      <HomePageGate />
    </Suspense>
  );
}
