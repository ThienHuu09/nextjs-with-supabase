import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient, hasAdminClientConfig } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const CODE_PATTERN = /^SLIDE[A-Z0-9]{6}$/i;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ paymentCode: string }> },
) {
  const { paymentCode } = await context.params;
  const normalized = paymentCode.trim().toUpperCase();

  if (!CODE_PATTERN.test(normalized)) {
    return NextResponse.json(
      { error: "Mã đơn hàng không hợp lệ." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (hasAdminClientConfig()) {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("cart_orders")
      .select("payment_code, payment_status, paid_at, total_vnd")
      .eq("payment_code", normalized)
      .maybeSingle();

    if (!error && data) {
      return NextResponse.json(data, {
        headers: { "Cache-Control": "no-store" },
      });
    }
  }

  // Fallback without service_role: use SECURITY DEFINER RPC get_order_payment_status
  const supabase = await createClient();
  const { data: rpcRows, error: rpcError } = await supabase.rpc(
    "get_order_payment_status",
    { p_payment_code: normalized },
  );

  if (!rpcError && Array.isArray(rpcRows) && rpcRows.length > 0) {
    return NextResponse.json(rpcRows[0], {
      headers: { "Cache-Control": "no-store" },
    });
  }

  // Last fallback: direct select (works for authenticated owner / admin)
  const { data, error } = await supabase
    .from("cart_orders")
    .select("payment_code, payment_status, paid_at, total_vnd")
    .eq("payment_code", normalized)
    .maybeSingle();

  if (error || !data) {
    return NextResponse.json(
      { error: "Không tìm thấy đơn hàng." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(data, {
    headers: { "Cache-Control": "no-store" },
  });
}
