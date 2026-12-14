"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LogIn,
  LogOut,
  Package,
  ShieldCheck,
  ShoppingBag,
  User,
} from "lucide-react";
import { isAdminEmail } from "@/lib/admin-auth";
import { createClient } from "@/lib/supabase/client";
import { hasEnvVars } from "@/lib/utils";
import { useCart } from "./CartProvider";

export function NavbarAuthSlot({
  mobile = false,
  onNavigate,
}: {
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  const { itemCount, openCart } = useCart();
  const router = useRouter();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!hasEnvVars) {
      setLoaded(true);
      return;
    }
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
      setLoaded(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
      setLoaded(true);
    });

    return () => subscription.unsubscribe();
  }, []);

  const isAdmin = isAdminEmail(userEmail);

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    onNavigate?.();
    router.refresh();
  };

  if (mobile) {
    return (
      <div className="mt-1.5 flex flex-col gap-1.5 border-t border-[var(--brand-line)] pt-2.5">
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            openCart();
          }}
          className="flex min-h-[46px] items-center justify-between rounded-2xl bg-white/[0.06] px-4 text-base font-semibold text-white hover:bg-white/10"
        >
          <span className="flex items-center gap-2.5">
            <ShoppingBag className="h-4 w-4 text-[var(--brand-a4)]" />
            <span>Giỏ hàng</span>
          </span>
          <span className="rounded-full bg-[var(--brand-a4)] px-2.5 py-0.5 text-xs font-extrabold text-[var(--brand-ink)]">
            {itemCount}
          </span>
        </button>

        {loaded && userEmail ? (
          <>
            {isAdmin && (
              <Link
                href="/admin"
                onClick={onNavigate}
                className="flex min-h-[46px] items-center justify-between rounded-2xl border border-emerald-400/35 bg-emerald-500/15 px-4 text-base font-bold text-emerald-200 hover:bg-emerald-500/25"
              >
                <span className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-300" />
                  <span>Trang Quản trị (Admin)</span>
                </span>
                <span className="text-xs">→</span>
              </Link>
            )}
            <Link
              href="/don-hang"
              onClick={onNavigate}
              className="flex min-h-[46px] items-center justify-between rounded-2xl px-4 text-base font-medium text-[var(--brand-tx)] hover:bg-white/10"
            >
              <span className="flex items-center gap-2.5">
                <Package className="h-4 w-4 text-[var(--brand-a4)]" />
                <span>Đơn hàng của tôi</span>
              </span>
              <span className="max-w-[140px] truncate text-xs text-[var(--brand-mu)]">
                {userEmail}
              </span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex min-h-[44px] items-center gap-2.5 rounded-2xl px-4 text-sm font-medium text-red-300 hover:bg-red-500/10"
            >
              <LogOut className="h-4 w-4" />
              <span>Đăng xuất</span>
            </button>
          </>
        ) : (
          <Link
            href="/auth/login"
            onClick={onNavigate}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-[var(--brand-a4)] px-4 text-base font-bold text-[var(--brand-ink)] hover:bg-white"
          >
            <LogIn className="h-4 w-4" />
            <span>Đăng nhập / Đăng ký</span>
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={openCart}
        aria-label={`Mở giỏ hàng (${itemCount} gói)`}
        className="relative inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--brand-line)] bg-white/[0.06] px-3.5 text-sm font-semibold text-white transition-colors hover:border-[var(--brand-a4)] hover:bg-white/10"
      >
        <ShoppingBag className="h-4 w-4 text-[var(--brand-a4)]" />
        <span className="hidden sm:inline">Giỏ</span>
        {itemCount > 0 && (
          <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--brand-a4)] px-1.5 text-[11px] font-extrabold text-[var(--brand-ink)]">
            {itemCount}
          </span>
        )}
      </button>

      {loaded && userEmail ? (
        <div className="hidden items-center gap-1 md:flex">
          {isAdmin && (
            <Link
              href="/admin"
              className="inline-flex h-10 items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 text-xs font-bold text-emerald-200 transition-colors hover:bg-emerald-400 hover:text-[#070A1A]"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Admin</span>
            </Link>
          )}
          <Link
            href="/don-hang"
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--brand-line)] bg-[rgba(169,155,255,0.12)] px-3.5 text-xs font-semibold text-[var(--brand-a4)] transition-colors hover:bg-[var(--brand-a4)] hover:text-[var(--brand-ink)]"
          >
            <User className="h-3.5 w-3.5" />
            <span>Đơn hàng</span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            title={`Đăng xuất (${userEmail})`}
            aria-label="Đăng xuất"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--brand-line)] bg-white/[0.04] text-[var(--brand-mu)] transition-colors hover:bg-red-500/15 hover:text-red-300"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <Link
          href="/auth/login"
          className="hidden h-10 items-center gap-1.5 rounded-full bg-[var(--brand-a4)] px-3.5 text-xs font-bold text-[var(--brand-ink)] transition-colors hover:bg-white md:inline-flex"
        >
          <LogIn className="h-3.5 w-3.5" />
          <span>Đăng nhập</span>
        </Link>
      )}
    </div>
  );
}
