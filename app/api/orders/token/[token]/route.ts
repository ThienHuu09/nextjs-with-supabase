import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const cleanToken = token.trim();

  if (!UUID_REGEX.test(cleanToken)) {
    return NextResponse.json(
      { error: "Không tìm thấy đơn hàng." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_public_order_by_token", {
    p_token: cleanToken,
  });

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
