import { Suspense } from "react";
import { EnvVarWarning } from "@/components/env-var-warning";
import { Footer } from "@/components/site/Footer";
import { HeroSection } from "@/components/site/HeroSection";
import { HomeContent } from "@/components/site/HomeContent";
import { HomeSkeleton } from "@/components/site/HomeSkeleton";
import { Navbar } from "@/components/site/Navbar";
import { hasEnvVars } from "@/lib/utils";

export default function Home() {
  return (
    <div className="min-h-screen bg-[var(--brand-bg)] text-[var(--brand-tx)]">
      <Navbar />

      <main>
        <HeroSection />

        {!hasEnvVars ? (
          <div className="mx-auto max-w-3xl px-4 py-16">
            <EnvVarWarning />
          </div>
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
