"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LogIn,
  LogOut,
  Shield,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import { isAdminEmail } from "@/lib/admin-auth";
import { createClient } from "@/lib/supabase/client";
import { hasEnvVars } from "@/lib/utils";
import { useCart } from "./CartProvider";

export function NavbarAuthSlot({
  mobile = false,
  compactCartOnly = false,
  onNavigate,
}: {
  mobile?: boolean;
  compactCartOnly?: boolean;
  onNavigate?: () => void;
}) {
  const { itemCount, openCart } = useCart();
  const router = useRouter();
  const [profile, setProfile] = useState<{
    email: string;
    fullName: string | null;
    avatarUrl: string | null;
  } | null>(null);
  const [isRpcAdmin, setIsRpcAdmin] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (compactCartOnly || !hasEnvVars) {
      setLoaded(true);
      return;
    }
    const supabase = createClient();
    const loadProfile = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setProfile(null);
        setIsRpcAdmin(false);
        setLoaded(true);
        return;
      }
      const [{ data }, { data: adminStatus }] = await Promise.all([
        supabase
          .from("profiles")
          .select("full_name, avatar_url, email")
          .eq("id", user.id)
          .maybeSingle(),
        supabase.rpc("is_studio_admin"),
      ]);
      setProfile({
        email: data?.email ?? user.email ?? "",
        fullName:
          data?.full_name ??
          user.user_metadata?.full_name ??
          user.user_metadata?.name ??
          null,
        avatarUrl:
          data?.avatar_url ??
          user.user_metadata?.avatar_url ??
          user.user_metadata?.picture ??
          null,
      });
      setIsRpcAdmin(adminStatus === true);
      setLoaded(true);
    };
    void loadProfile();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setProfile(null);
        setIsRpcAdmin(false);
        setLoaded(true);
      } else {
        window.setTimeout(() => {
          void loadProfile();
        }, 0);
      }
    });

    return () => subscription.unsubscribe();
  }, [compactCartOnly]);

  const isAdmin = isRpcAdmin || isAdminEmail(profile?.email ?? null);

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    onNavigate?.();
    router.refresh();
  };

  if (compactCartOnly) {
    return (
      <button
        type="button"
        onClick={openCart}
        aria-label={`Mở giỏ hàng (${itemCount} gói)`}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--brand-line)] bg-white/[0.06] text-white transition-colors hover:border-[var(--brand-a4)] hover:bg-white/10"
      >
        <ShoppingBag className="h-4 w-4 text-[var(--brand-a4)]" />
        {itemCount > 0 && (
          <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--brand-a4)] px-1 text-[10px] font-extrabold text-[var(--brand-ink)] shadow-sm">
            {itemCount}
          </span>
        )}
      </button>
    );
  }

  if (mobile) {
    return (
      <div className="mt-2 flex flex-col gap-1.5 border-t border-[var(--brand-line)] pt-3">
        <button
          type="button"
          onClick={() => {
            onNavigate?.();
            openCart();
          }}
          className="flex min-h-[44px] items-center justify-between rounded-2xl bg-white/[0.06] px-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
        >
          <span className="flex items-center gap-2.5">
            <ShoppingBag className="h-4 w-4 text-[var(--brand-a4)]" />
            <span>Giỏ hàng</span>
          </span>
          <span className="rounded-full bg-[var(--brand-a4)] px-2.5 py-0.5 text-xs font-extrabold text-[var(--brand-ink)]">
            {itemCount}
          </span>
        </button>

        {loaded && profile ? (
          <>
            {isAdmin && (
              <>
                <Link
                  href="/admin"
                  onClick={onNavigate}
                  className="flex min-h-[44px] items-center justify-between rounded-2xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 text-sm font-bold text-emerald-200 transition-colors hover:bg-emerald-500/25"
                >
                  <span className="flex items-center gap-2.5">
                    <ShieldCheck className="h-4 w-4 text-emerald-300" />
                    <span>Trang Quản trị (Admin)</span>
                  </span>
                  <span className="text-xs">→</span>
                </Link>
                <Link
                  href="/admin/feedback"
                  onClick={onNavigate}
                  className="flex min-h-[42px] items-center gap-2.5 rounded-2xl px-3.5 text-sm font-semibold text-[var(--brand-a4)] transition-colors hover:bg-white/10"
                >
                  <Shield className="h-4 w-4" />
                  <span>Quản trị feedback</span>
                </Link>
              </>
            )}
            <Link
              href="/don-hang"
              onClick={onNavigate}
              className="flex min-h-[44px] items-center justify-between rounded-2xl px-3.5 text-sm font-medium text-[var(--brand-tx)] transition-colors hover:bg-white/10"
            >
              <span className="flex items-center gap-2.5">
                {profile.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.avatarUrl}
                    alt=""
                    className="h-6 w-6 rounded-full object-cover"
                  />
                ) : (
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--brand-a4)] text-[11px] font-bold text-[var(--brand-ink)]">
                    {(profile.fullName || profile.email || "?")
                      .charAt(0)
                      .toUpperCase()}
                  </span>
                )}
                <span>Đơn hàng của tôi</span>
              </span>
              <span className="max-w-[100px] truncate text-xs text-[var(--brand-mu)]">
                {profile.fullName || profile.email}
              </span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="flex min-h-[42px] items-center gap-2.5 rounded-2xl px-3.5 text-sm font-medium text-red-300 transition-colors hover:bg-red-500/10"
            >
              <LogOut className="h-4 w-4" />
              <span>Đăng xuất</span>
            </button>
          </>
        ) : (
          <Link
            href="/auth/login"
            onClick={onNavigate}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[var(--brand-a4)] px-4 text-sm font-bold text-[var(--brand-ink)] transition-colors hover:bg-white"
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
        className="relative inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--brand-line)] bg-white/[0.06] px-3 text-xs font-semibold text-white transition-colors hover:border-[var(--brand-a4)] hover:bg-white/10"
      >
        <ShoppingBag className="h-4 w-4 text-[var(--brand-a4)]" />
        <span className="hidden xl:inline">Giỏ</span>
        {itemCount > 0 && (
          <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--brand-a4)] px-1.5 text-[11px] font-extrabold text-[var(--brand-ink)]">
            {itemCount}
          </span>
        )}
      </button>

      {loaded && profile ? (
        <div className="flex items-center gap-1">
          {isAdmin && (
            <>
              <Link
                href="/admin"
                className="inline-flex h-10 items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 text-xs font-bold text-emerald-200 transition-colors hover:bg-emerald-400 hover:text-[#070A1A]"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Admin</span>
              </Link>
              <Link
                href="/admin/feedback"
                title="Quản trị feedback ẩn danh"
                className="inline-flex h-10 items-center gap-1 rounded-full border border-[var(--brand-line)] px-2.5 text-xs font-semibold text-[var(--brand-a4)] transition-colors hover:bg-white/10"
              >
                <Shield className="h-3.5 w-3.5" />
                <span className="hidden 2xl:inline">QL Góp ý</span>
              </Link>
            </>
          )}
          <Link
            href="/don-hang"
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--brand-line)] bg-[rgba(169,155,255,0.12)] px-3 text-xs font-semibold text-[var(--brand-a4)] transition-colors hover:bg-[var(--brand-a4)] hover:text-[var(--brand-ink)]"
          >
            {profile.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={profile.avatarUrl}
                alt=""
                className="h-5 w-5 rounded-full object-cover"
              />
            ) : (
              <span className="grid h-5 w-5 place-items-center rounded-full bg-[var(--brand-a4)] text-[10px] font-bold text-[var(--brand-ink)]">
                {(profile.fullName || profile.email || "?")
                  .charAt(0)
                  .toUpperCase()}
              </span>
            )}
            <span className="max-w-[80px] truncate">
              {profile.fullName || profile.email}
            </span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            title={`Đăng xuất (${profile.email})`}
            aria-label="Đăng xuất"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--brand-line)] bg-white/[0.04] text-[var(--brand-mu)] transition-colors hover:bg-red-500/15 hover:text-red-300"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <Link
          href="/auth/login"
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[var(--brand-a4)] px-3.5 text-xs font-bold text-[var(--brand-ink)] transition-colors hover:bg-white"
        >
          <LogIn className="h-3.5 w-3.5" />
          <span>Đăng nhập</span>
        </Link>
      )}
    </div>
  );
}
