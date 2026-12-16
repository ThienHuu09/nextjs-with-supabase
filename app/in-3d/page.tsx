import { Suspense } from "react";
import type { Metadata } from "next";
import { Footer } from "@/components/site/Footer";
import {
  AdminMaintenanceBanner,
  MaintenanceScreen,
} from "@/components/site/MaintenanceScreen";
import { Navbar } from "@/components/site/Navbar";
import { Print3dOrderClient } from "@/components/site/Print3dOrderClient";
import { isAdminEmail } from "@/lib/admin-auth";
import { getMaintenanceStatus } from "@/lib/maintenance";
import { PREVIEW_SERVICES } from "@/lib/preview-data";
import { createClient } from "@/lib/supabase/server";
import { hasEnvVars } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Dịch vụ In 3D & Thiết kế 3D | 3D&Slide Studio",
  description:
    "Đặt in 3D theo gram nhựa (PLA 1.200đ/g, PETG 1.000đ/g, ABS 1.800đ/g, TPU 2.300đ/g) và thiết kế file CAD 3D theo yêu cầu.",
};

async function Print3dLoader({
  searchParams,
}: {
  searchParams: Promise<{ service?: string }>;
}) {
  const sp = await searchParams;
  const initialService =
    sp.service === "design_3d" ? "design_3d" : "print_3d";

  let cad3dServiceId =
    PREVIEW_SERVICES.find((s) => s.slug === "cad-3d")?.id ??
    "51b8ec6f-66aa-4d18-a02b-2599db6f12ca";
  let defaultName = "";
  let defaultEmail = "";

  let isMaintenanceAdminPreview = false;

  if (hasEnvVars) {
    const supabase = await createClient();
    const [maintenance, svcRes, userRes] = await Promise.all([
      getMaintenanceStatus(),
      supabase
        .from("services")
        .select("id")
        .eq("slug", "cad-3d")
        .maybeSingle(),
      supabase.auth.getUser(),
    ]);

    const user = userRes.data.user;
    if (maintenance.maintenanceMode) {
      if (!isAdminEmail(user?.email)) {
        return <MaintenanceScreen message={maintenance.maintenanceMessage} />;
      }
      isMaintenanceAdminPreview = true;
    }

    if (svcRes.data?.id) {
      cad3dServiceId = svcRes.data.id as string;
    }

    if (user) {
      defaultEmail = user.email ?? "";
      defaultName =
        (user.user_metadata?.full_name as string | undefined) ||
        (user.user_metadata?.name as string | undefined) ||
        "";
    }
  }

  return (
    <>
      <Print3dOrderClient
        initialService={initialService}
        cad3dServiceId={cad3dServiceId}
        defaultName={defaultName}
        defaultEmail={defaultEmail}
      />
      {isMaintenanceAdminPreview && <AdminMaintenanceBanner />}
    </>
  );
}

function Print3dSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-28 sm:px-6">
      <div className="h-10 w-72 animate-pulse rounded-2xl bg-white/10" />
      <div className="mt-6 h-32 animate-pulse rounded-3xl bg-white/5" />
      <div className="mt-6 h-96 animate-pulse rounded-3xl bg-white/5" />
    </div>
  );
}

export default function In3dPage({
  searchParams,
}: {
  searchParams: Promise<{ service?: string }>;
}) {
  return (
    <div className="min-h-screen overflow-x-clip bg-[var(--brand-bg)] text-[var(--brand-tx)]">
      <Navbar />
      <main>
        <Suspense fallback={<Print3dSkeleton />}>
          <Print3dLoader searchParams={searchParams} />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
