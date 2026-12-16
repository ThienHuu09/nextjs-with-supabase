import { timingSafeEqual } from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { notifyOrderPaid } from "@/lib/discord";
import { extractEmailAddress, sendOrderPaidEmail } from "@/lib/email";
import { extractPaymentCode } from "@/lib/sepay";
import { createAdminClient, hasAdminClientConfig } from "@/lib/supabase/admin";

interface SepayWebhookPayload {
  id?: string | number;
  gateway?: string;
  transactionDate?: string;
  accountNumber?: string;
  code?: string | null;
  content?: string;
  transferType?: string;
  transferAmount?: number | string;
  referenceCode?: string;
  description?: string;
}

function verifyApiKey(request: NextRequest, expectedSecret: string): boolean {
  const authHeader = request.headers.get("authorization") ?? "";
  const xApiKey = request.headers.get("x-api-key") ?? "";
  const querySecret = request.nextUrl.searchParams.get("secret") ?? "";

  let provided = xApiKey.trim() || querySecret.trim();
  if (!provided && authHeader) {
    const match = authHeader.match(/^(?:Apikey|Bearer)\s+(.+)$/i);
    provided = match ? match[1].trim() : authHeader.trim();
  }

  if (!provided) return false;

  const a = Buffer.from(provided);
  const b = Buffer.from(expectedSecret);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  const expectedSecret = process.env.SEPAY_WEBHOOK_SECRET?.trim();
  if (!expectedSecret) {
    return NextResponse.json(
      { success: false, error: "SEPAY_WEBHOOK_SECRET is not configured" },
      { status: 500 },
    );
  }

  if (!verifyApiKey(request, expectedSecret)) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    );
  }

  if (!hasAdminClientConfig()) {
    return NextResponse.json(
      { success: false, error: "SUPABASE_SERVICE_ROLE_KEY is not configured" },
      { status: 500 },
    );
  }

  let payload: SepayWebhookPayload;
  try {
    payload = (await request.json()) as SepayWebhookPayload;
  } catch {
    return NextResponse.json(
      { success: false, error: "Invalid JSON payload" },
      { status: 400 },
    );
  }

  // Only confirm incoming money transfers
  if (payload.transferType && payload.transferType.toLowerCase() !== "in") {
    return NextResponse.json({ success: true, ignored: "not_in_transfer" });
  }

  const rawText = [payload.code, payload.content, payload.description]
    .filter(Boolean)
    .join(" ");
  const paymentCode = extractPaymentCode(rawText);

  if (!paymentCode) {
    return NextResponse.json({ success: true, ignored: "no_payment_code" });
  }

  const transferAmount = Number(payload.transferAmount ?? 0);
  const txId = payload.id
    ? String(payload.id)
    : payload.referenceCode
      ? String(payload.referenceCode)
      : `sepay-${paymentCode}-${Date.now()}`;

  const admin = createAdminClient();

  const { data: order, error: findError } = await admin
    .from("cart_orders")
    .select(
      "id, payment_code, public_token, user_id, customer_name, contact, total_vnd, payment_status, sepay_transaction_id",
    )
    .eq("payment_code", paymentCode)
    .maybeSingle();

  if (findError) {
    return NextResponse.json(
      { success: false, error: "Database lookup failed" },
      { status: 500 },
    );
  }

  if (!order) {
    return NextResponse.json({ success: true, ignored: "order_not_found" });
  }

  if (order.payment_status === "paid") {
    return NextResponse.json({
      success: true,
      already_paid: true,
      payment_code: paymentCode,
    });
  }

  if (!Number.isFinite(transferAmount) || transferAmount < order.total_vnd) {
    return NextResponse.json({
      success: false,
      reason: "insufficient_amount",
      expected: order.total_vnd,
      received: transferAmount,
    });
  }

  const { error: updateError } = await admin
    .from("cart_orders")
    .update({
      payment_status: "paid",
      fulfillment_status: "paid_waiting",
      sepay_transaction_id: txId,
      paid_at: new Date().toISOString(),
    })
    .eq("id", order.id)
    .eq("payment_status", "pending");

  if (updateError) {
    return NextResponse.json(
      { success: false, error: "Failed to update order status" },
      { status: 500 },
    );
  }

  await admin
    .from("cart_order_events")
    .insert({
      order_id: order.id,
      type: "paid",
      message: `SePay tự động xác nhận (GD: ${txId})`,
    })
    .then(() => undefined, () => undefined);

  await notifyOrderPaid({
    paymentCode,
    customerName: order.customer_name,
    contact: order.contact,
    totalVnd: order.total_vnd,
    transferAmount,
    txId,
  });

  // Auto-notify customer via Email (non-blocking)
  let paidProfileEmail: string | null = null;
  if (order.user_id) {
    const { data: prof } = await admin
      .from("profiles")
      .select("email")
      .eq("id", order.user_id)
      .maybeSingle();
    paidProfileEmail = (prof?.email as string | null) ?? null;
  }
  await sendOrderPaidEmail({
    to: extractEmailAddress(order.contact, paidProfileEmail),
    customerName: order.customer_name,
    paymentCode,
    totalVnd: order.total_vnd,
    publicToken: (order.public_token as string | null) ?? null,
  });

  return NextResponse.json({
    success: true,
    payment_code: paymentCode,
    payment_status: "paid",
  });
}
