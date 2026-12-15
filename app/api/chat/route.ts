import { NextResponse, type NextRequest } from "next/server";
import { isAdminEmail } from "@/lib/admin-auth";
import { createAdminClient, hasAdminClientConfig } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const scope = searchParams.get("scope")?.trim() ?? "";
  const sessionId = searchParams.get("sessionId")?.trim() ?? "";
  const token = searchParams.get("token")?.trim() ?? "";

  const supabase = await createClient();

  if (scope === "admin") {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user || !isAdminEmail(user.email)) {
      return NextResponse.json(
        { messages: [] },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }

    const db = hasAdminClientConfig() ? createAdminClient() : supabase;
    const { data, error } = await db
      .from("support_messages")
      .select("id, session_id, order_id, sender, sender_name, message, created_at")
      .order("created_at", { ascending: true })
      .limit(300);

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
