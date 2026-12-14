import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";

function safeNext(value: string | null) {
  return value?.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\")
    ? value
    : "/";
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const code = searchParams.get("code");
  const destination = safeNext(searchParams.get("next"));
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = process.env.NODE_ENV === "production" && forwardedHost
    ? forwardedHost.split(",")[0].trim()
    : request.nextUrl.host;
  const protocol = process.env.NODE_ENV === "production"
    ? request.headers.get("x-forwarded-proto")?.split(",")[0].trim() || "https"
    : request.nextUrl.protocol.replace(":", "");
  const origin = `${protocol}://${host}`;
  const redirectUrl = new URL(destination, origin);

  if (redirectUrl.origin !== origin) {
    redirectUrl.href = new URL("/", origin).href;
  }

  if (!code) {
    redirectUrl.pathname = "/auth/error";
    redirectUrl.searchParams.set("error", "Không tìm thấy mã xác thực Google.");
    return NextResponse.redirect(redirectUrl);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    redirectUrl.pathname = "/auth/error";
    redirectUrl.searchParams.set("error", "Đăng nhập Google thất bại. Vui lòng thử lại.");
  }

  return NextResponse.redirect(redirectUrl);
}
