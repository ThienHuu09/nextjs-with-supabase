import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import type { Studio3dModelRow } from "@/app/actions";
import { AdminDashboardClient } from "@/components/site/AdminDashboardClient";
import { Footer } from "@/components/site/Footer";
import { Navbar } from "@/components/site/Navbar";
import { isAdminEmail } from "@/lib/admin-auth";
import {
  isValidWeatherThemeSetting,
  type WeatherThemeSetting,
} from "@/lib/seasonal-theme";
import { createAdminClient, hasAdminClientConfig } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type {
  CustomerRequest,
  OrderItem,
  OrderWithItems,
  SupportMessage,
  Voucher,
} from "@/lib/types";

async function AdminLoader() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/auth/login");
  }

  if (!isAdminEmail(user.email)) {
    return (
      <div className="mx-auto max-w-md px-4 pb-20 pt-36 text-center">
        <div className="glass-surface rounded-3xl p-8">
          <ShieldAlert className="mx-auto h-12 w-12 text-amber-300" />
          <h1 className="mt-4 font-display text-2xl font-extrabold text-white">
            Chỉ dành cho Quản trị viên
          </h1>
          <p className="mt-2 text-sm text-[var(--brand-mu)]">
            Tài khoản <strong className="text-white">{user.email}</strong> chưa
            nằm trong danh sách Admin của nhóm.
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

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;

  const [
    ordersRes,
    requestsRes,
    servicesRes,
    messagesRes,
    statsRes,
    vouchersRes,
    models3dRes,
  ] = await Promise.all([
      db
        .from("cart_orders")
        .select(
          "id, payment_code, public_token, user_id, customer_name, contact, details, deadline, total_vnd, payment_status, fulfillment_status, started_at, delivery_url, delivery_note, delivered_at, warranty_until, assigned_to, internal_note, shipping_address, ghn_order_code, attachment_urls, sepay_transaction_id, paid_at, created_at, cart_order_items(id, order_id, service_id, service_name, addon_ids, addon_names, is_rush, quantity, unit_price_vnd, line_total_vnd, created_at)",
        )
        .order("created_at", { ascending: false })
        .limit(500),
      db
        .from("requests")
        .select(
          "id, customer_name, contact, service_id, addon_ids, is_rush, details, deadline, status, attachment_urls, quoted_price_vnd, quote_note, quoted_at, quote_payment_code, created_at",
        )
        .order("created_at", { ascending: false })
        .limit(500),
      db.from("services").select("id, name"),
      db
        .from("support_messages")
        .select("id, session_id, order_id, sender, sender_name, message, created_at")
        .order("created_at", { ascending: true })
        .limit(300),
      db
        .from("studio_admin_stats")
        .select(
          "revenue_reset_at, delivered_count_override, maintenance_mode, maintenance_message, weather_theme, rush_orders_paused, rush_paused_message",
        )
        .eq("id", 1)
        .maybeSingle(),
      db
        .from("vouchers")
        .select(
          "id, code, discount_percent, description, max_uses, used_count, expires_at, is_active, created_by, created_at",
        )
        .order("created_at", { ascending: false })
        .limit(500),
      db
        .from("studio_3d_models")
        .select(
          "id, title, description, source, category, image_url, external_url, author_name, recommended_material, estimated_weight_grams, likes_count, downloads_count, created_at",
        )
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(100),
    ]);

  const serviceNameMap = new Map(
    (servicesRes.data ?? []).map((s) => [s.id as string, s.name as string]),
  );

  const orders: OrderWithItems[] = (ordersRes.data ?? []).map((row) => ({
    ...(row as Omit<OrderWithItems, "order_items">),
    order_items: ((row as { cart_order_items?: OrderItem[] })
      .cart_order_items ?? []) as OrderItem[],
  }));

  const requests: CustomerRequest[] = (requestsRes.data ?? []).map((row) => ({
    ...(row as CustomerRequest),
    service_name: serviceNameMap.get(row.service_id as string),
  }));

  const supportMessages = (messagesRes.data ?? []) as SupportMessage[];
  const vouchers = (vouchersRes.error ? [] : (vouchersRes.data ?? [])) as Voucher[];
  const studio3dModels = (
    models3dRes.error ? [] : (models3dRes.data ?? [])
  ) as Studio3dModelRow[];
  let statsData = statsRes.data as
    | {
        revenue_reset_at: string | null;
        delivered_count_override: number | null;
        maintenance_mode: boolean | null;
        maintenance_message: string | null;
        weather_theme?: string | null;
        rush_orders_paused?: boolean | null;
        rush_paused_message?: string | null;
      }
    | null;

  if (
    statsRes.error &&
    (statsRes.error.message?.includes("weather_theme") ||
      statsRes.error.message?.includes("rush_orders_paused"))
  ) {
    const fallbackStats = await db
      .from("studio_admin_stats")
      .select(
        "revenue_reset_at, delivered_count_override, maintenance_mode, maintenance_message",
      )
      .eq("id", 1)
      .maybeSingle();
    statsData = fallbackStats.data as typeof statsData;
  }

  const statsRow = statsData;

  const weatherTheme: WeatherThemeSetting = isValidWeatherThemeSetting(
    statsRow?.weather_theme,
  )
    ? statsRow.weather_theme
    : "auto";

  return (
    <AdminDashboardClient
      adminEmail={user.email ?? ""}
      orders={orders}
      requests={requests}
      supportMessages={supportMessages}
      vouchers={vouchers}
      initialStudio3dModels={studio3dModels}
      initialWeatherTheme={weatherTheme}
      initialRushStatus={{
        rushOrdersPaused: Boolean(statsRow?.rush_orders_paused),
        rushPausedMessage: statsRow?.rush_paused_message ?? null,
      }}
      initialStats={{
        revenueResetAt: statsRow?.revenue_reset_at ?? null,
        deliveredCountOverride: statsRow?.delivered_count_override ?? null,
        maintenanceMode: Boolean(statsRow?.maintenance_mode),
        maintenanceMessage: statsRow?.maintenance_message ?? null,
      }}
    />
  );
}

function AdminSkeleton() {
  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-28 sm:px-6">
      <div className="h-10 w-64 animate-pulse rounded-xl bg-white/10" />
      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="h-24 animate-pulse rounded-2xl bg-white/5" />
        <div className="h-24 animate-pulse rounded-2xl bg-white/5" />
        <div className="h-24 animate-pulse rounded-2xl bg-white/5" />
        <div className="h-24 animate-pulse rounded-2xl bg-white/5" />
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <div className="min-h-screen bg-[var(--brand-bg)] text-[var(--brand-tx)]">
      <Navbar />
      <main>
        <Suspense fallback={<AdminSkeleton />}>
          <AdminLoader />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
