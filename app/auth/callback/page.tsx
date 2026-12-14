"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function AuthCallbackPage() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function completeAuth() {
      const searchParams = new URLSearchParams(window.location.search);
      const rawNext = searchParams.get("next") ?? "/don-hang";
      const next =
        rawNext.startsWith("/") &&
        !rawNext.startsWith("//") &&
        !rawNext.startsWith("/\\")
          ? rawNext
          : "/don-hang";

      // If Supabase returned PKCE code or token_hash in query string, forward to /auth/confirm
      const code = searchParams.get("code");
      const tokenHash = searchParams.get("token_hash");
      if (code || tokenHash) {
        window.location.replace(
          `/auth/confirm${window.location.search}`,
        );
        return;
      }

      // Implicit flow tokens arrive in URL hash (#access_token=...&refresh_token=...)
      const hash = window.location.hash.startsWith("#")
        ? window.location.hash.slice(1)
        : "";
      const hashParams = new URLSearchParams(hash);

      const errDesc =
        hashParams.get("error_description") ||
        hashParams.get("error") ||
        searchParams.get("error_description") ||
        searchParams.get("error");

      if (errDesc) {
        if (active) setErrorMessage(errDesc);
        return;
      }

      const accessToken = hashParams.get("access_token");
      const refreshToken = hashParams.get("refresh_token");

      if (!accessToken || !refreshToken) {
        if (active) {
          setErrorMessage(
            "Link đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu gửi lại email mới.",
          );
        }
        return;
      }

      const supabase = createClient();
      const { error } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });

      if (error) {
        if (active) {
          setErrorMessage(
            error.message || "Không thể hoàn tất đăng nhập. Vui lòng thử lại.",
          );
        }
        return;
      }

      window.location.replace(next);
    }

    completeAuth();

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="flex min-h-svh w-full items-center justify-center bg-[var(--brand-bg)] p-6 text-[var(--brand-tx)]">
      <div className="glass-surface w-full max-w-sm rounded-3xl p-7 text-center">
        {errorMessage ? (
          <div className="space-y-4">
            <h1 className="font-display text-xl font-extrabold text-white">
              Chưa thể đăng nhập
            </h1>
            <p className="text-sm leading-relaxed text-[var(--brand-mu)]">
              {errorMessage}
            </p>
            <Link
              href="/auth/login"
              className="inline-flex min-h-[44px] w-full items-center justify-center rounded-2xl bg-[var(--brand-a4)] px-5 text-sm font-bold text-[var(--brand-ink)] hover:bg-white"
            >
              Quay lại trang đăng nhập
            </Link>
          </div>
        ) : (
          <div className="space-y-3 py-4">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-[var(--brand-a4)]" />
            <h1 className="font-display text-lg font-bold text-white">
              Đang xác thực đăng nhập...
            </h1>
            <p className="text-xs text-[var(--brand-mu)]">
              Vui lòng chờ trong giây lát.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
