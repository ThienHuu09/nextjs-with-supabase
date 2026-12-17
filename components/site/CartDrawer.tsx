"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  LogIn,
  Mail,
  Minus,
  Plus,
  QrCode,
  ShoppingBag,
  TicketPercent,
  Trash2,
  Truck,
  X,
  Zap,
} from "lucide-react";
import {
  createCartOrderAction,
  notifyCustomerTransferredAction,
  validateVoucherAction,
} from "@/app/actions";
import { formatVnd } from "@/lib/format";
import { useDeviceType } from "@/lib/hooks/useDeviceType";
import { createClient } from "@/lib/supabase/client";
import type { OrderAttachment } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { computeCartItemUnitPrice, useCart } from "./CartProvider";
import { FileAttachmentPicker } from "./FileAttachmentPicker";

export function CartDrawer() {
  const {
    items,
    itemCount,
    totalVnd,
    isOpen,
    openCart,
    closeCart,
    updateQuantity,
    removeItem,
    clearCart,
    activePayment,
    setActivePayment,
    shippingAddress: cartShippingAddress,
    setShippingAddress: setCartShippingAddress,
  } = useCart();

  const { isMobile } = useDeviceType();

  const [customerName, setCustomerName] = useState("");
  const [contact, setContact] = useState("");
  const [details, setDetails] = useState("");
  const [deadline, setDeadline] = useState("");
  const [wantGhnShipping, setWantGhnShipping] = useState(false);
  const [shippingAddress, setShippingAddress] = useState("");
  const [attachments, setAttachments] = useState<OrderAttachment[]>([]);

  // Auto-sync GHN shipping address entered on /in-3d into checkout drawer
  useEffect(() => {
    if (cartShippingAddress.trim()) {
      setWantGhnShipping(true);
      setShippingAddress(cartShippingAddress);
    }
  }, [cartShippingAddress]);
  const [website, setWebsite] = useState("");
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [transferNotified, setTransferNotified] = useState(false);
  const [notifyingTransfer, setNotifyingTransfer] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const [voucherInput, setVoucherInput] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState<{
    code: string;
    discountPercent: number;
    description?: string | null;
  } | null>(null);
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const [checkingVoucher, setCheckingVoucher] = useState(false);

  const has3dPrintInCart = items.some((i) => i.serviceId === "print-3d");

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCart();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, closeCart]);

  const discountVnd = appliedVoucher
    ? Math.round((totalVnd * appliedVoucher.discountPercent) / 100)
    : 0;
  const finalTotalVnd = Math.max(0, totalVnd - discountVnd);

  const handleApplyVoucher = async () => {
    const trimmed = voucherInput.trim().toUpperCase();
    if (!trimmed) {
      setVoucherError("Vui lòng nhập mã voucher.");
      return;
    }
    setCheckingVoucher(true);
    setVoucherError(null);
    const res = await validateVoucherAction(trimmed);
    setCheckingVoucher(false);

    if (!res.ok || !res.code || !res.discountPercent) {
      setAppliedVoucher(null);
      setVoucherError(res.message);
      return;
    }

    setAppliedVoucher({
      code: res.code,
      discountPercent: res.discountPercent,
      description: res.description,
    });
    setVoucherInput(res.code);
    setVoucherError(null);
  };

  // Prefill logged-in customer details
  useEffect(() => {
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ) {
      return;
    }
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      const user = data.user;
      if (user) {
        setUserEmail(user.email ?? null);
        const fullName =
          (user.user_metadata?.full_name as string | undefined) || "";
        if (fullName) {
          setCustomerName((prev) => prev || fullName);
        }
        if (user.email) {
          setContact((prev) => prev || user.email!);
        }
      }
    });
  }, [isOpen]);

  // Reset QR confirmation state whenever a different order's QR is opened
  useEffect(() => {
    setPaymentConfirmed(false);
    setTransferNotified(false);
    setErrorMessage(null);
  }, [activePayment?.paymentCode]);

  // Poll SePay payment status every 3s while QR is open
  useEffect(() => {
    if (!activePayment || paymentConfirmed) return;

    let cancelled = false;
    const checkStatus = async () => {
      try {
        const res = await fetch(
          `/api/orders/${encodeURIComponent(activePayment.paymentCode)}/status`,
          { cache: "no-store" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as { payment_status?: string };
        if (!cancelled && data.payment_status === "paid") {
          setPaymentConfirmed(true);
          clearCart();
        }
      } catch {
        // Retry on next tick
      }
    };

    const interval = window.setInterval(checkStatus, 3000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [activePayment, paymentConfirmed, clearCart]);

  const handleCopy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    startTransition(async () => {
      const result = await createCartOrderAction({
        customer_name: customerName,
        contact,
        details,
        deadline,
        shipping_address:
          wantGhnShipping && shippingAddress.trim()
            ? shippingAddress.trim()
            : undefined,
        website,
        voucherCode: appliedVoucher?.code,
        attachments,
        items: items.map((item) => ({
          serviceId: item.serviceId,
          addonIds: item.addonIds,
          isRush: item.isRush,
          quantity: item.quantity,
          print3d: item.print3d,
        })),
      });

      if (result.status === "error" || !result.paymentCode || !result.qrUrl) {
        setErrorMessage(
          result.message || "Không thể tạo đơn hàng. Vui lòng thử lại.",
        );
        return;
      }

      setPaymentConfirmed(false);
      setTransferNotified(false);
      setAttachments([]);
      setCartShippingAddress("");
      setAppliedVoucher(null);
      setVoucherInput("");
      setVoucherError(null);
      setActivePayment({
        paymentCode: result.paymentCode,
        publicToken: result.publicToken,
        totalVnd: result.totalVnd ?? finalTotalVnd,
        qrUrl: result.qrUrl,
        bank: result.bank ?? "VPBank",
        acc: result.acc ?? "",
        holder: result.holder ?? "",
        store: result.store,
      });
    });
  };

  const handleCloseAll = () => {
    closeCart();
    if (paymentConfirmed) {
      setActivePayment(null);
      setPaymentConfirmed(false);
    }
  };

  return (
    <>
      {/* Sticky Bottom Cart Bar for Mobile (auto-detected) */}
      {isMobile && !isOpen && (itemCount > 0 || activePayment) && (
        <div className="fixed inset-x-3 bottom-3 z-40 pb-[env(safe-area-inset-bottom)]">
          <button
            type="button"
            onClick={openCart}
            className="flex min-h-[54px] w-full items-center justify-between gap-3 rounded-2xl border border-[var(--brand-a4)]/50 bg-[var(--brand-bar)] px-4 py-3 text-left shadow-[0_14px_40px_-8px_rgba(7,6,26,0.95)] backdrop-blur-xl"
          >
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-[var(--brand-a4)] text-[var(--brand-ink)]">
                {activePayment ? (
                  <QrCode className="h-5 w-5" />
                ) : (
                  <ShoppingBag className="h-5 w-5" />
                )}
              </span>
              <div>
                <div className="text-xs font-semibold text-[var(--brand-a4)]">
                  {activePayment
                    ? `Đang chờ thanh toán ${activePayment.paymentCode}`
                    : `${itemCount} gói trong giỏ hàng`}
                </div>
                <div className="font-display text-base font-extrabold tabular-nums text-white">
                  {formatVnd(activePayment ? activePayment.totalVnd : totalVnd)}
                </div>
              </div>
            </div>
            <span className="rounded-xl bg-gradient-to-r from-[var(--brand-a1)] to-[var(--brand-a2)] px-3.5 py-2 text-xs font-bold text-white">
              {activePayment ? "Mở mã QR" : "Thanh toán →"}
            </span>
          </button>
        </div>
      )}

      {/* Drawer (Desktop) / Bottom Sheet (Mobile) */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/70 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseAll();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Giỏ hàng và thanh toán SePay"
            className={cn(
              "flex flex-col border-[var(--brand-line)] bg-[#0A0922] text-[var(--brand-tx)] shadow-2xl",
              isMobile
                ? "mt-auto max-h-[90dvh] w-full rounded-t-[28px] border-t pb-[env(safe-area-inset-bottom)]"
                : "ml-auto h-full w-full max-w-lg border-l",
            )}
          >
            {/* Mobile drag handle */}
            {isMobile && (
              <div className="flex justify-center pt-2.5">
                <span className="h-1.5 w-12 rounded-full bg-white/20" />
              </div>
            )}

            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-[var(--brand-line)] px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-[rgba(169,155,255,0.16)] text-[var(--brand-a4)]">
                  {activePayment ? (
                    <QrCode className="h-5 w-5" />
                  ) : (
                    <ShoppingBag className="h-5 w-5" />
                  )}
                </span>
                <div>
                  <h2 className="font-display text-lg font-extrabold text-white">
                    {activePayment
                      ? paymentConfirmed
                        ? "Thanh toán thành công"
                        : "Quét mã QR SePay"
                      : `Giỏ hàng (${itemCount})`}
                  </h2>
                  <p className="text-xs text-[var(--brand-mu)]">
                    {activePayment
                      ? `Mã đơn: ${activePayment.paymentCode}`
                      : "Chọn nhiều gói và thanh toán 1 lần qua VietQR"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                aria-label="Đóng giỏ hàng"
                onClick={handleCloseAll}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--brand-line)] bg-white/5 text-[var(--brand-tx)] hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 py-5">
              {activePayment ? (
                /* SEPAY QR PAYMENT VIEW */
                <div className="space-y-5">
                  {paymentConfirmed ? (
                    <div className="rounded-3xl border border-emerald-400/40 bg-emerald-500/15 p-6 text-center">
                      <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-300" />
                      <h3 className="mt-3 font-display text-2xl font-extrabold text-white">
                        Đã xác nhận thanh toán!
                      </h3>
                      <p className="mt-2 text-sm text-emerald-100/90">
                        SePay đã ghi nhận{" "}
                        <strong>{formatVnd(activePayment.totalVnd)}</strong> cho
                        đơn <strong>{activePayment.paymentCode}</strong>. Nhóm sẽ
                        liên hệ triển khai ngay cho bạn.
                      </p>
                      <div className="mt-3 flex items-start gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5 text-left text-xs leading-relaxed text-amber-100">
                        <Mail className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                        <span>
                          Tiến độ và link hoàn thành đơn sẽ được gửi qua email (
                          <span className="font-mono text-amber-200">
                            3dslidestudio@gmail.com
                          </span>
                          ). Vui lòng kiểm tra cả <strong>Thư rác (Spam)</strong>{" "}
                          nếu chưa thấy mail nhé!
                        </span>
                      </div>
                      <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                        {userEmail && (
                          <Link
                            href="/don-hang"
                            onClick={handleCloseAll}
                            className="inline-flex min-h-[44px] items-center justify-center rounded-2xl bg-[var(--brand-a4)] px-5 text-sm font-bold text-[var(--brand-ink)] hover:bg-white"
                          >
                            Xem đơn hàng của tôi
                          </Link>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          onClick={handleCloseAll}
                          className="min-h-[44px] rounded-2xl border-[var(--brand-line)] bg-white/5 text-white hover:bg-white/10"
                        >
                          Đóng lại
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-center gap-2 rounded-2xl border border-[var(--brand-a4)]/35 bg-[rgba(169,155,255,0.1)] px-4 py-3 text-xs font-semibold text-[var(--brand-a4)]">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>
                          Đang chờ chuyển khoản... Màn hình tự động cập nhật ngay
                          khi nhóm xác nhận.
                        </span>
                      </div>

                      {activePayment.publicToken && (
                        <div className="space-y-2.5 rounded-2xl border border-[var(--brand-a4)]/40 bg-[rgba(169,155,255,0.12)] p-3.5 text-xs">
                          <p className="leading-relaxed text-white">
                            Vui lòng <strong>lưu lại trang theo dõi</strong> để
                            xem tiến độ đơn hàng. Nhóm cũng tự động gửi{" "}
                            <strong>mail báo tiến độ &amp; hoàn thành đơn</strong>{" "}
                            — nhớ kiểm tra cả <strong>Thư rác (Spam)</strong> nếu
                            chưa thấy email nhé!
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy(
                                  "track",
                                  `${window.location.origin}/don-hang/${activePayment.publicToken}`,
                                )
                              }
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--brand-a4)] px-3 py-1.5 font-bold text-[var(--brand-ink)] hover:bg-white"
                            >
                              {copiedField === "track" ? (
                                <>
                                  <Check className="h-3.5 w-3.5" />
                                  <span>Đã sao chép link</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>Sao chép link theo dõi</span>
                                </>
                              )}
                            </button>
                            <Link
                              href={`/don-hang/${activePayment.publicToken}`}
                              onClick={closeCart}
                              className="inline-flex min-h-[36px] items-center rounded-xl border border-[var(--brand-line)] bg-white/[0.06] px-3 py-1.5 font-semibold text-white hover:bg-white/10"
                            >
                              Mở trang tiến độ →
                            </Link>
                          </div>
                        </div>
                      )}

                      <div className="mx-auto w-fit overflow-hidden rounded-3xl border border-white/15 bg-white p-3 shadow-xl">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={activePayment.qrUrl}
                          alt={`Mã QR thanh toán SePay cho đơn ${activePayment.paymentCode}`}
                          className="h-auto w-[260px] max-w-full rounded-2xl"
                        />
                      </div>

                      <div className="space-y-2.5 rounded-2xl border border-[var(--brand-line)] bg-white/[0.04] p-4 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[var(--brand-mu)]">
                            Ngân hàng
                          </span>
                          <span className="font-bold text-white">
                            {activePayment.bank}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[var(--brand-mu)]">
                            Chủ tài khoản
                          </span>
                          <span className="font-bold text-white">
                            {activePayment.holder}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[var(--brand-mu)]">
                            Số tài khoản
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy("acc", activePayment.acc)}
                            className="inline-flex items-center gap-1.5 font-mono font-bold text-[var(--brand-a4)] hover:text-white"
                          >
                            <span>{activePayment.acc}</span>
                            {copiedField === "acc" ? (
                              <Check className="h-3.5 w-3.5 text-emerald-300" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[var(--brand-mu)]">
                            Số tiền
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy("amount", String(activePayment.totalVnd))
                            }
                            className="inline-flex items-center gap-1.5 font-display text-base font-extrabold text-white hover:text-[var(--brand-a4)]"
                          >
                            <span>{formatVnd(activePayment.totalVnd)}</span>
                            {copiedField === "amount" ? (
                              <Check className="h-3.5 w-3.5 text-emerald-300" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-2 border-t border-[var(--brand-line)] pt-2.5">
                          <span className="text-[var(--brand-mu)]">
                            Nội dung CK (bắt buộc)
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy("code", activePayment.paymentCode)
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[rgba(169,155,255,0.16)] px-2.5 py-1 font-mono text-sm font-extrabold text-[var(--brand-a4)] hover:bg-[rgba(169,155,255,0.28)]"
                          >
                            <span>{activePayment.paymentCode}</span>
                            {copiedField === "code" ? (
                              <Check className="h-3.5 w-3.5 text-emerald-300" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2.5">
                        {errorMessage && (
                          <div className="rounded-2xl border border-red-400/40 bg-red-500/15 px-3.5 py-2.5 text-xs font-medium text-red-100">
                            {errorMessage}
                          </div>
                        )}
                        {transferNotified ? (
                          <div className="flex items-start gap-2 rounded-2xl border border-sky-400/40 bg-sky-500/15 p-3.5 text-xs leading-relaxed text-sky-100">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
                            <span>
                              Đã gửi thông báo tới nhóm kiểm tra! Giữ nguyên màn
                              hình này — hệ thống sẽ tự động chuyển sang{" "}
                              <strong>Đã thanh toán</strong> ngay khi nhóm xác
                              nhận.
                            </span>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            disabled={notifyingTransfer}
                            onClick={async () => {
                              setNotifyingTransfer(true);
                              setErrorMessage(null);
                              const res = await notifyCustomerTransferredAction(
                                {
                                  paymentCode: activePayment.paymentCode,
                                  totalVnd: activePayment.totalVnd,
                                  customerName,
                                  contact,
                                },
                              );
                              setNotifyingTransfer(false);
                              if (!res.ok) {
                                setErrorMessage(res.message);
                                return;
                              }
                              setTransferNotified(true);
                            }}
                            className="min-h-[48px] w-full rounded-2xl bg-emerald-400 text-sm font-extrabold text-[#070A1A] shadow-[0_10px_28px_-10px_rgba(52,211,153,0.7)] hover:bg-emerald-300 disabled:opacity-60"
                          >
                            {notifyingTransfer ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                <span>Đang báo nhóm kiểm tra...</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-4 w-4" />
                                <span>Tôi đã chuyển khoản xong</span>
                              </>
                            )}
                          </Button>
                        )}

                        <p className="text-center text-xs leading-relaxed text-[var(--brand-mu)]">
                          Giữ nguyên nội dung chuyển khoản{" "}
                          <strong className="text-white">
                            {activePayment.paymentCode}
                          </strong>{" "}
                          rồi bấm nút trên để nhóm xác nhận ngay.
                        </p>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => setActivePayment(null)}
                        className="w-full rounded-2xl text-xs text-[var(--brand-mu)] hover:bg-white/5 hover:text-white"
                      >
                        ← Quay lại chỉnh giỏ hàng
                      </Button>
                    </>
                  )}
                </div>
              ) : items.length === 0 ? (
                /* EMPTY CART */
                <div className="flex flex-col items-center justify-center py-14 text-center">
                  <span className="grid h-16 w-16 place-items-center rounded-3xl border border-[var(--brand-line)] bg-white/[0.04] text-[var(--brand-a4)]">
                    <ShoppingBag className="h-7 w-7" />
                  </span>
                  <h3 className="mt-4 font-display text-lg font-bold text-white">
                    Giỏ hàng đang trống
                  </h3>
                  <p className="mt-1.5 max-w-xs text-sm text-[var(--brand-mu)]">
                    Chọn các gói slide giá cố định ở mục Dịch vụ &amp; Giá để
                    thêm vào giỏ và thanh toán nhanh bằng QR SePay.
                  </p>
                  <Button
                    type="button"
                    onClick={() => {
                      closeCart();
                      document
                        .getElementById("dich-vu")
                        ?.scrollIntoView({ behavior: "smooth" });
                    }}
                    className="mt-5 min-h-[44px] rounded-2xl bg-[var(--brand-a4)] px-6 font-bold text-[var(--brand-ink)] hover:bg-white"
                  >
                    Xem các gói dịch vụ
                  </Button>
                </div>
              ) : (
                /* CART ITEMS + CHECKOUT FORM */
                <div className="space-y-6">
                  {/* Optional login reminder */}
                  {!userEmail && (
                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--brand-line)] bg-[rgba(169,155,255,0.08)] p-3.5 text-xs">
                      <span className="text-[var(--brand-mu)]">
                        Đăng nhập để lưu lịch sử đơn hàng &amp; theo dõi trạng
                        thái thanh toán.
                      </span>
                      <Link
                        href="/auth/login"
                        onClick={closeCart}
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[var(--brand-a4)] px-3 py-1.5 font-bold text-[var(--brand-ink)] hover:bg-white"
                      >
                        <LogIn className="h-3.5 w-3.5" />
                        Đăng nhập
                      </Link>
                    </div>
                  )}

                  {/* Items list */}
                  <div className="space-y-3">
                    {items.map((item) => {
                      const unitPrice = computeCartItemUnitPrice(item);
                      return (
                        <div
                          key={item.cartItemId}
                          className="rounded-2xl border border-[var(--brand-line)] bg-white/[0.04] p-4"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="font-display text-base font-bold text-white">
                                {item.serviceName}
                              </div>
                              {item.addonNames.length > 0 && (
                                <p className="mt-1 text-xs text-[var(--brand-mu)]">
                                  + {item.addonNames.join(", ")}
                                </p>
                              )}
                              {item.isRush && (
                                <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[rgba(169,155,255,0.18)] px-2 py-0.5 text-[11px] font-semibold text-[var(--brand-a4)]">
                                  <Zap className="h-3 w-3" />
                                  Gấp trong ngày (x{item.rushMultiplier})
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              aria-label={`Xóa ${item.serviceName}`}
                              onClick={() => removeItem(item.cartItemId)}
                              className="rounded-lg p-1.5 text-[var(--brand-mu)] hover:bg-red-500/15 hover:text-red-300"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="mt-3 flex items-center justify-between gap-3 border-t border-[var(--brand-line)] pt-3">
                            <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--brand-line)] bg-white/[0.04] p-1">
                              <button
                                type="button"
                                aria-label="Giảm số lượng"
                                onClick={() =>
                                  updateQuantity(item.cartItemId, -1)
                                }
                                className="grid h-8 w-8 place-items-center rounded-lg text-white hover:bg-white/10"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="min-w-[28px] text-center text-sm font-bold text-white">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label="Tăng số lượng"
                                onClick={() =>
                                  updateQuantity(item.cartItemId, 1)
                                }
                                className="grid h-8 w-8 place-items-center rounded-lg text-white hover:bg-white/10"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <div className="font-display text-base font-extrabold text-[var(--brand-a4)]">
                              {formatVnd(unitPrice * item.quantity)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Checkout form */}
                  <form onSubmit={handleCheckout} className="space-y-4">
                    <input
                      type="text"
                      name="website"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      className="hidden"
                      tabIndex={-1}
                      autoComplete="off"
                    />

                    {errorMessage && (
                      <div className="flex items-start gap-2.5 rounded-2xl border border-red-400/40 bg-red-500/15 p-3.5 text-xs text-red-100">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
                        <span>{errorMessage}</span>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="cart_customer_name"
                        className="text-xs font-semibold text-white"
                      >
                        Họ tên <span className="text-[var(--brand-a3)]">*</span>
                      </Label>
                      <Input
                        id="cart_customer_name"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Ví dụ: Nguyễn Minh Anh"
                        className="h-11 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-sm text-white placeholder:text-[var(--brand-mu)]/60"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="cart_contact"
                        className="text-xs font-semibold text-white"
                      >
                        Liên hệ (Zalo / Instagram / Email){" "}
                        <span className="text-[var(--brand-a3)]">*</span>
                      </Label>
                      <Input
                        id="cart_contact"
                        required
                        value={contact}
                        onChange={(e) => setContact(e.target.value)}
                        placeholder="SĐT Zalo, @instagram hoặc email"
                        className="h-11 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-sm text-white placeholder:text-[var(--brand-mu)]/60"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="cart_details"
                        className="text-xs font-semibold text-white"
                      >
                        Mô tả yêu cầu / link tài liệu
                      </Label>
                      <textarea
                        id="cart_details"
                        rows={3}
                        value={details}
                        onChange={(e) => setDetails(e.target.value)}
                        placeholder="Chủ đề slide, số lượng slide, link Google Docs/Drive..."
                        className="w-full rounded-xl border border-[var(--brand-line)] bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder:text-[var(--brand-mu)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--brand-a4)]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold text-white">
                        File tài liệu đính kèm (Ảnh, PDF, Word, Excel, PPTX...)
                      </Label>
                      <FileAttachmentPicker
                        files={attachments}
                        onChange={setAttachments}
                        compact
                      />
                    </div>

                    {/* Optional GHN Shipping Address (especially useful for 3D prints) */}
                    <div className="space-y-2 rounded-2xl border border-[var(--brand-line)] bg-white/[0.03] p-3.5">
                      <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-white">
                        <input
                          type="checkbox"
                          checked={wantGhnShipping}
                          onChange={(e) => setWantGhnShipping(e.target.checked)}
                          className="h-4 w-4 rounded border-white/30 accent-[var(--brand-a4)]"
                        />
                        <Truck className="h-4 w-4 text-orange-300" />
                        <span>
                          Giao hàng tận nơi qua GHN{" "}
                          <span className="font-normal text-[var(--brand-mu)]">
                            ({has3dPrintInCart ? "Khuyến nghị cho đơn in 3D" : "không bắt buộc"})
                          </span>
                        </span>
                      </label>
                      {wantGhnShipping && (
                        <div className="space-y-1.5 pt-1">
                          <Input
                            type="text"
                            value={shippingAddress}
                            onChange={(e) => setShippingAddress(e.target.value)}
                            placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/TP + SĐT nhận hàng"
                            className="h-10 rounded-xl border-orange-400/35 bg-white/[0.06] text-xs text-white placeholder:text-[var(--brand-mu)]/60"
                          />
                          <p className="text-[11px] text-[var(--brand-mu)]">
                            Khi gửi hàng, Admin sẽ cập nhật mã vận đơn GHN để bạn
                            tra cứu trực tiếp trên{" "}
                            <span className="font-mono text-orange-200">
                              donhang.ghn.vn
                            </span>
                            .
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="cart_deadline"
                        className="flex items-center gap-1.5 text-xs font-semibold text-white"
                      >
                        <Clock className="h-3.5 w-3.5 text-[var(--brand-a3)]" />
                        <span>Hạn chót mong muốn (không bắt buộc)</span>
                      </Label>
                      <Input
                        id="cart_deadline"
                        type="datetime-local"
                        value={deadline}
                        onChange={(e) => setDeadline(e.target.value)}
                        className="h-11 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-sm text-white [color-scheme:dark]"
                      />
                    </div>

                    {/* Voucher / Mã giảm giá */}
                    <div className="space-y-2 rounded-2xl border border-[var(--brand-line)] bg-white/[0.04] p-3.5">
                      <Label
                        htmlFor="cart_voucher"
                        className="flex items-center gap-1.5 text-xs font-semibold text-white"
                      >
                        <TicketPercent className="h-4 w-4 text-[var(--brand-a4)]" />
                        <span>Mã giảm giá (Voucher)</span>
                      </Label>

                      {appliedVoucher ? (
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-xs">
                          <div className="min-w-0">
                            <span className="font-mono font-extrabold text-emerald-200">
                              {appliedVoucher.code}
                            </span>
                            <span className="ml-2 rounded-full bg-emerald-400 px-2 py-0.5 text-[11px] font-extrabold text-[#070A1A]">
                              -{appliedVoucher.discountPercent}%
                            </span>
                            {appliedVoucher.description && (
                              <p className="mt-0.5 truncate text-[11px] text-emerald-100/80">
                                {appliedVoucher.description}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setAppliedVoucher(null);
                              setVoucherError(null);
                            }}
                            className="shrink-0 rounded-lg border border-white/15 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/10"
                          >
                            Gỡ
                          </button>
                        </div>
                      ) : (
                        <div className="flex gap-2">
                          <Input
                            id="cart_voucher"
                            type="text"
                            maxLength={32}
                            value={voucherInput}
                            onChange={(e) => {
                              setVoucherInput(e.target.value.toUpperCase());
                              if (voucherError) setVoucherError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                void handleApplyVoucher();
                              }
                            }}
                            placeholder="Nhập mã voucher..."
                            className="h-10 flex-1 rounded-xl border-[var(--brand-line)] bg-white/[0.06] font-mono text-xs font-bold uppercase text-white placeholder:font-sans placeholder:font-normal placeholder:text-[var(--brand-mu)]/60"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            disabled={checkingVoucher || !voucherInput.trim()}
                            onClick={() => void handleApplyVoucher()}
                            className="h-10 shrink-0 rounded-xl border-[var(--brand-a3)]/45 bg-[rgba(169,155,255,0.14)] px-4 text-xs font-bold text-[var(--brand-a4)] hover:bg-[var(--brand-a4)] hover:text-[var(--brand-ink)]"
                          >
                            {checkingVoucher ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              "Áp dụng"
                            )}
                          </Button>
                        </div>
                      )}

                      {voucherError && (
                        <p className="text-[11px] font-medium text-red-300">
                          {voucherError}
                        </p>
                      )}
                    </div>

                    <div className="rounded-2xl border border-[var(--brand-a3)]/35 bg-gradient-to-r from-[rgba(91,75,239,0.22)] to-[rgba(169,155,255,0.12)] p-4">
                      {appliedVoucher && (
                        <div className="mb-2 space-y-1 border-b border-white/10 pb-2 text-xs">
                          <div className="flex items-center justify-between text-[var(--brand-mu)]">
                            <span>Tạm tính</span>
                            <span className="line-through">
                              {formatVnd(totalVnd)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between font-semibold text-emerald-300">
                            <span>
                              Voucher {appliedVoucher.code} (-
                              {appliedVoucher.discountPercent}%)
                            </span>
                            <span>-{formatVnd(discountVnd)}</span>
                          </div>
                        </div>
                      )}
                      <div className="flex items-baseline justify-between">
                        <span className="text-sm font-semibold text-white">
                          Tổng thanh toán
                        </span>
                        <span className="font-display text-2xl font-extrabold text-[var(--brand-a4)]">
                          {formatVnd(finalTotalVnd)}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[var(--brand-mu)]">
                        Giá &amp; mã giảm giá được kiểm tra lại tự động ở máy chủ
                        khi tạo mã QR SePay.
                      </p>
                    </div>

                    <Button
                      type="submit"
                      disabled={isPending}
                      className="min-h-[50px] w-full rounded-2xl bg-[var(--brand-a4)] text-sm font-extrabold text-[var(--brand-ink)] shadow-[0_14px_34px_-10px_var(--brand-a3)] hover:bg-white disabled:opacity-60"
                    >
                      {isPending ? (
                        <>
                          <Loader2 className="h-5 w-5 animate-spin" />
                          <span>Đang tạo mã QR SePay...</span>
                        </>
                      ) : (
                        <>
                          <QrCode className="h-5 w-5" />
                          <span>Tạo đơn &amp; Thanh toán QR SePay</span>
                        </>
                      )}
                    </Button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
