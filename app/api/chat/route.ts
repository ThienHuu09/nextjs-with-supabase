import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const sessionId = searchParams.get("sessionId")?.trim() ?? "";
  const token = searchParams.get("token")?.trim() ?? "";

  const supabase = await createClient();

  if (token) {
    if (!UUID_REGEX.test(token)) {
      return NextResponse.json(
        { messages: [] },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }
    const { data, error } = await supabase.rpc("get_order_chat_by_token", {
      p_token: token,
    });
    if (error) {
      return NextResponse.json(
        { messages: [] },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      { messages: data ?? [] },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (sessionId && sessionId.length >= 8 && sessionId.length <= 80) {
    const { data, error } = await supabase.rpc(
      "get_support_messages_by_session",
      { p_session_id: sessionId },
    );
    if (error) {
      return NextResponse.json(
        { messages: [] },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      { messages: data ?? [] },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(
    { messages: [] },
    { status: 400, headers: { "Cache-Control": "no-store" } },
  );
}
