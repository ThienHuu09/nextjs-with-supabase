import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Footer } from "@/components/site/Footer";
import { Navbar } from "@/components/site/Navbar";
import {
  AdminMaintenanceBanner,
  MaintenanceScreen,
} from "@/components/site/MaintenanceScreen";
import { OrderHistoryClient } from "@/components/site/OrderHistoryClient";
import { isAdminEmail } from "@/lib/admin-auth";
import { getMaintenanceStatus } from "@/lib/maintenance";
import { createClient } from "@/lib/supabase/server";
import type { CustomerRequest, OrderItem, OrderWithItems } from "@/lib/types";

async function OrderHistoryLoader() {
  const [maintenance, supabase] = await Promise.all([
    getMaintenanceStatus(),
    createClient(),
  ]);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (maintenance.maintenanceMode && !isAdminEmail(user?.email)) {
    return <MaintenanceScreen message={maintenance.maintenanceMessage} />;
  }

  if (!user) {
    redirect("/auth/login");
  }

  const [ordersRes, requestsRes, servicesRes] = await Promise.all([
    supabase
      .from("cart_orders")
      .select(
        "id, payment_code, public_token, user_id, customer_name, contact, details, deadline, total_vnd, payment_status, fulfillment_status, started_at, delivery_url, delivery_note, delivered_at, warranty_until, shipping_address, ghn_order_code, sepay_transaction_id, paid_at, created_at, cart_order_items(id, order_id, service_id, service_name, addon_ids, addon_names, is_rush, quantity, unit_price_vnd, line_total_vnd, created_at)",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("requests")
      .select(
        "id, customer_name, contact, service_id, addon_ids, is_rush, details, deadline, status, quoted_price_vnd, quote_note, quoted_at, quote_payment_code, created_at",
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase.from("services").select("id, name"),
  ]);

  const serviceNameMap = new Map(
    (servicesRes.data ?? []).map((s) => [s.id as string, s.name as string]),
  );

  const orders: OrderWithItems[] = (ordersRes.data ?? []).map((row) => ({
    ...(row as Omit<OrderWithItems, "order_items">),
    order_items: ((row as { cart_order_items?: OrderItem[] }).cart_order_items ??
      []) as OrderItem[],
  }));

  const requests: CustomerRequest[] = (requestsRes.data ?? []).map((row) => ({
    ...(row as CustomerRequest),
    service_name: serviceNameMap.get(row.service_id as string),
  }));

  return (
    <>
      <OrderHistoryClient
        userEmail={user.email ?? ""}
        orders={orders}
        requests={requests}
      />
      {maintenance.maintenanceMode && <AdminMaintenanceBanner />}
    </>
  );
}

function OrderHistorySkeleton() {
  return (
    <div className="mx-auto max-w-4xl px-4 pb-20 pt-28 sm:px-6">
      <div className="h-8 w-56 animate-pulse rounded-xl bg-white/10" />
      <div className="mt-8 space-y-4">
        <div className="h-40 animate-pulse rounded-3xl bg-white/5" />
        <div className="h-40 animate-pulse rounded-3xl bg-white/5" />
      </div>
    </div>
  );
}

export default function DonHangPage() {
  return (
    <div className="min-h-screen bg-[var(--brand-bg)] text-[var(--brand-tx)]">
      <Navbar />
      <main>
        <Suspense fallback={<OrderHistorySkeleton />}>
          <OrderHistoryLoader />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
