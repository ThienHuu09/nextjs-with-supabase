import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer } from "@/components/site/Footer";
import { Navbar } from "@/components/site/Navbar";
import { PublicOrderTimelineClient } from "@/components/site/PublicOrderTimelineClient";
import { createClient } from "@/lib/supabase/server";
import type { PublicOrderTimeline } from "@/lib/types";

export const metadata: Metadata = {
  title: "Theo dõi tiến độ đơn hàng | 3D&Slide Studio",
  robots: {
    index: false,
    follow: false,
  },
};

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function OrderTimelineLoader({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const cleanToken = token.trim();

  if (!UUID_REGEX.test(cleanToken)) {
    notFound();
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_order_by_token", {
    p_token: cleanToken,
  });

  if (error || !data) {
    return (
      <div className="mx-auto max-w-md px-4 pb-20 pt-36 text-center">
        <div className="glass-surface rounded-3xl p-8">
          <h1 className="font-display text-2xl font-extrabold text-white">
            Không tìm thấy đơn hàng
          </h1>
          <p className="mt-2 text-sm text-[var(--brand-mu)]">
            Link theo dõi không hợp lệ hoặc đơn hàng không tồn tại.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex min-h-[44px] items-center justify-center rounded-2xl bg-[var(--brand-a4)] px-6 text-sm font-bold text-[var(--brand-ink)] hover:bg-white"
          >
            Quay về trang chủ
          </Link>
        </div>
      </div>
    );
  }

  return (
    <PublicOrderTimelineClient
      token={cleanToken}
      initialOrder={data as PublicOrderTimeline}
    />
  );
}

function TimelineSkeleton() {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-20 pt-28 sm:px-6">
      <div className="h-20 animate-pulse rounded-3xl bg-white/10" />
      <div className="mt-6 h-80 animate-pulse rounded-3xl bg-white/5" />
    </div>
  );
}

export default function PublicOrderTrackingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <div className="min-h-screen overflow-x-clip bg-[var(--brand-bg)] text-[var(--brand-tx)]">
      <Navbar />
      <main>
        <Suspense fallback={<TimelineSkeleton />}>
          <OrderTimelineLoader params={params} />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
