"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Ban,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  Package,
  QrCode,
  Sparkles,
  Truck,
  Zap,
} from "lucide-react";
import { ensureQuoteOrderAction } from "@/app/actions";
import { formatVnd } from "@/lib/format";
import { buildSepayQrUrl, getSepayConfig } from "@/lib/sepay";
import type { CustomerRequest, OrderWithItems } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useCart } from "./CartProvider";

function formatDateTimeVi(iso: string): string {
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function OrderHistoryClient({
  userEmail,
  orders,
  requests,
}: {
  userEmail: string;
  orders: OrderWithItems[];
  requests: CustomerRequest[];
}) {
  const router = useRouter();
  const { setActivePayment, openCart } = useCart();
  const [busyQuoteId, setBusyQuoteId] = useState<string | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  const orderByCode = new Map(orders.map((o) => [o.payment_code, o]));

  const handlePayQuotedRequest = async (req: CustomerRequest) => {
    setQuoteError(null);
    const existing = req.quote_payment_code
      ? orderByCode.get(req.quote_payment_code)
      : undefined;

    if (existing && existing.payment_status === "pending") {
      handleOpenQr(existing);
      return;
    }

    setBusyQuoteId(req.id);
    const res = await ensureQuoteOrderAction(req.id);
    setBusyQuoteId(null);

    if (!res.ok || !res.paymentCode) {
      setQuoteError(
        res.message || "Không thể mở mã QR thanh toán lúc này. Thử lại sau nhé.",
      );
      return;
    }

    if (res.alreadyPaid) {
      router.refresh();
      return;
    }

    const cfg = getSepayConfig();
    setActivePayment({
      paymentCode: res.paymentCode,
      publicToken: res.publicToken,
      totalVnd: res.totalVnd ?? req.quoted_price_vnd!,
      qrUrl:
        res.qrUrl ||
        buildSepayQrUrl({
          amount: res.totalVnd ?? req.quoted_price_vnd!,
          des: res.paymentCode,
          showinfo: true,
        }),
      bank: cfg.bank,
      acc: cfg.acc,
      holder: cfg.holder,
      store: cfg.store,
    });
    openCart();
    router.refresh();
  };

  const handleOpenQr = (order: OrderWithItems) => {
    const cfg = getSepayConfig();
    setActivePayment({
      paymentCode: order.payment_code,
      totalVnd: order.total_vnd,
      qrUrl: buildSepayQrUrl({
        amount: order.total_vnd,
        des: order.payment_code,
        showinfo: true,
      }),
      bank: cfg.bank,
      acc: cfg.acc,
      holder: cfg.holder,
      store: cfg.store,
    });
    openCart();
  };

  return (
    <div className="mx-auto max-w-4xl px-4 pb-20 pt-28 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-a4)] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Quay về trang chủ</span>
          </Link>
          <h1 className="mt-3 font-display text-3xl font-extrabold text-white sm:text-4xl">
            Đơn hàng của tôi
          </h1>
          <p className="mt-1 text-sm text-[var(--brand-mu)]">
            Tài khoản: <span className="text-white">{userEmail}</span>
          </p>
        </div>
      </div>

      {/* Email & Spam-check Notice */}
      <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-100">
        <Mail className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
        <p>
          <strong>Lưu ý nhận thông báo qua email:</strong> Nhóm sẽ tự động gửi
          email báo giá, xác nhận thanh toán,{" "}
          <strong>báo cáo tiến độ và hoàn thành đơn</strong> từ{" "}
          <span className="font-mono text-amber-200">3dslidestudio@gmail.com</span>.
          Nếu chưa thấy mail, bạn nhớ kiểm tra cả mục{" "}
          <strong>Thư rác (Spam / Junk)</strong> nhé!
        </p>
      </div>

      {/* Section 1: Cart Orders */}
      <section className="mt-10 space-y-4">
        <div className="flex items-center gap-2 text-lg font-bold text-white">
          <Package className="h-5 w-5 text-[var(--brand-a4)]" />
          <h2>Đơn hàng giỏ hàng ({orders.length})</h2>
        </div>

        {orders.length === 0 ? (
          <div className="glass-surface rounded-3xl p-7 text-center text-sm text-[var(--brand-mu)]">
            Bạn chưa có đơn hàng giỏ hàng nào. Hãy chọn gói slide ở trang chủ và
            thêm vào giỏ nhé!
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const isPaid = order.payment_status === "paid";
              const isPending = order.payment_status === "pending";
              const isDelivered =
                order.fulfillment_status === "delivered" &&
                Boolean(order.delivery_url);

              const stepIndex = isDelivered ? 3 : isPaid ? 2 : isPending ? 1 : 0;

              return (
                <div
                  key={order.id}
                  className="glass-surface rounded-3xl p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--brand-line)] pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-extrabold text-[var(--brand-a4)]">
                          {order.payment_code}
                        </span>
                        {isDelivered ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-purple-400/40 bg-purple-500/15 px-2.5 py-0.5 text-xs font-bold text-purple-200">
                            <Sparkles className="h-3.5 w-3.5" />
                            Đã giao bài
                          </span>
                        ) : isPaid ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-200">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Đã thanh toán • Đang làm bài
                          </span>
                        ) : isPending ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-200">
                            <Clock className="h-3.5 w-3.5" />
                            Chờ thanh toán
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-zinc-500/40 bg-zinc-500/15 px-2.5 py-0.5 text-xs font-bold text-zinc-300">
                            <Ban className="h-3.5 w-3.5" />
                            {order.payment_status === "expired"
                              ? "Hết hạn"
                              : "Đã hủy"}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[var(--brand-mu)]">
                        Đặt lúc {formatDateTimeVi(order.created_at)}
                        {order.delivered_at
                          ? ` • Giao bài lúc ${formatDateTimeVi(order.delivered_at)}`
                          : order.paid_at
                            ? ` • Xác nhận lúc ${formatDateTimeVi(order.paid_at)}`
                            : ""}
                      </p>
                    </div>
                    <div className="font-display text-2xl font-extrabold tabular-nums text-white">
                      {formatVnd(order.total_vnd)}
                    </div>
                  </div>

                  {order.ghn_order_code && (
                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-orange-400/35 bg-orange-500/10 px-4 py-2.5 text-xs">
                      <div className="flex items-center gap-2 text-orange-100">
                        <Truck className="h-4 w-4 shrink-0 text-orange-300" />
                        <span>
                          Vận đơn GHN:{" "}
                          <strong className="font-mono text-white">
                            {order.ghn_order_code}
                          </strong>
                        </span>
                      </div>
                      <a
                        href={`https://donhang.ghn.vn/?order_code=${encodeURIComponent(order.ghn_order_code)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl bg-orange-400 px-3 py-1.5 text-[11px] font-extrabold text-[#070A1A] hover:bg-orange-300"
                      >
                        <span>Theo dõi GHN</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}

                  {/* 3-step visual progress bar */}
                  {stepIndex > 0 && (
                    <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[11px] font-semibold">
                      {[
                        { num: 1, label: "Thanh toán" },
                        { num: 2, label: "Đang thiết kế" },
                        { num: 3, label: "Nhận bài làm" },
                      ].map((step) => {
                        const done = stepIndex >= step.num;
                        return (
                          <div
                            key={step.num}
                            className={cn(
                              "rounded-xl border px-2 py-2",
                              done
                                ? "border-[var(--brand-a4)]/50 bg-[rgba(169,155,255,0.14)] text-white"
                                : "border-[var(--brand-line)] bg-white/[0.02] text-[var(--brand-mu)]",
                            )}
                          >
                            {done ? "✓ " : `${step.num}. `}
                            {step.label}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="mt-4 space-y-2.5">
                    {order.order_items.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--brand-line)] bg-white/[0.03] px-4 py-3 text-sm"
                      >
                        <div>
                          <div className="font-semibold text-white">
                            {item.service_name} × {item.quantity}
                          </div>
                          {item.addon_names.length > 0 && (
                            <div className="text-xs text-[var(--brand-mu)]">
                              + {item.addon_names.join(", ")}
                            </div>
                          )}
                          {item.is_rush && (
                            <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-a4)]">
                              <Zap className="h-3 w-3" />
                              Cần gấp trong ngày
                            </span>
                          )}
                        </div>
                        <div className="font-bold text-[var(--brand-a4)]">
                          {formatVnd(item.line_total_vnd)}
                        </div>
                      </div>
                    ))}
                  </div>

                  {order.details && (
                    <p className="mt-3 text-xs leading-relaxed text-[var(--brand-mu)]">
                      Ghi chú: {order.details}
                    </p>
                  )}

                  {/* Delivery button when completed */}
                  {isDelivered && order.delivery_url && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-purple-400/40 bg-purple-500/15 p-4">
                      <div className="text-xs text-purple-100">
                        <div className="text-sm font-bold text-white">
                          Bài làm của bạn đã hoàn thành!
                        </div>
                        <p className="mt-0.5 opacity-90">
                          Bảo hành chỉnh sửa lại miễn phí 1 lần trong 24 giờ sau
                          khi giao.
                        </p>
                      </div>
                      <a
                        href={order.delivery_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[var(--brand-a4)] px-5 text-sm font-extrabold text-[var(--brand-ink)] hover:bg-white"
                      >
                        <span>Mở / Tải bài làm</span>
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </div>
                  )}

                  {order.public_token && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--brand-line)] bg-white/[0.03] px-4 py-2.5 text-xs">
                      <span className="text-[var(--brand-mu)]">
                        Theo dõi timeline chi tiết &amp; thời hạn bảo hành 24h:
                      </span>
                      <Link
                        href={`/don-hang/${order.public_token}`}
                        className="font-bold text-[var(--brand-a4)] underline underline-offset-4 hover:text-white"
                      >
                        Xem trang tiến độ →
                      </Link>
                    </div>
                  )}

                  {isPending && (
                    <div className="mt-4 flex justify-end">
                      <Button
                        type="button"
                        onClick={() => handleOpenQr(order)}
                        className="min-h-[44px] rounded-2xl bg-[var(--brand-a4)] px-5 text-sm font-bold text-[var(--brand-ink)] hover:bg-white"
                      >
                        <QrCode className="h-4 w-4" />
                        <span>Mở mã QR thanh toán</span>
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: Quote Requests */}
      <section className="mt-12 space-y-4">
        <div className="flex items-center gap-2 text-lg font-bold text-white">
          <FileText className="h-5 w-5 text-[var(--brand-a4)]" />
          <h2>Yêu cầu báo giá đã gửi ({requests.length})</h2>
        </div>

        {requests.length === 0 ? (
          <div className="glass-surface rounded-3xl p-7 text-center text-sm text-[var(--brand-mu)]">
            Chưa có yêu cầu báo giá nào gắn với tài khoản này.
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((req) => (
              <div
                key={req.id}
                className="glass-surface rounded-3xl p-5 text-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-white">
                    {req.service_name || "Dịch vụ theo yêu cầu"}
                  </span>
                  <span className="rounded-full border border-[var(--brand-line)] bg-white/[0.06] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-a4)]">
                    {req.status === "completed"
                      ? "Hoàn thành"
                      : req.status === "quoted"
                        ? "Đã báo giá"
                        : req.status === "contacted"
                          ? "Đã liên hệ"
                          : "Mới gửi"}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--brand-mu)]">
                  {req.details}
                </p>

                {req.quoted_price_vnd && req.quoted_price_vnd > 0 && (() => {
                  const linkedOrder = req.quote_payment_code
                    ? orderByCode.get(req.quote_payment_code)
                    : undefined;
                  const isQuotePaid = linkedOrder?.payment_status === "paid";
                  const isQuoteBusy = busyQuoteId === req.id;

                  return (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/35 bg-emerald-500/15 p-3.5">
                      <div>
                        <div className="text-xs font-semibold text-emerald-200">
                          Báo giá từ 3D&amp;Slide Studio
                        </div>
                        <div className="font-display text-xl font-extrabold text-white">
                          {formatVnd(req.quoted_price_vnd)}
                        </div>
                        {req.quote_note && (
                          <p className="mt-0.5 text-xs text-emerald-100/90">
                            {req.quote_note}
                          </p>
                        )}
                      </div>
                      {isQuotePaid ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/50 bg-emerald-500/20 px-3.5 py-2 text-xs font-extrabold text-emerald-200">
                          <CheckCircle2 className="h-4 w-4" />
                          Đã thanh toán
                        </span>
                      ) : (
                        <Button
                          type="button"
                          disabled={isQuoteBusy}
                          onClick={() => void handlePayQuotedRequest(req)}
                          className="min-h-[42px] rounded-2xl bg-[var(--brand-a4)] px-4 text-xs font-extrabold text-[var(--brand-ink)] hover:bg-white"
                        >
                          {isQuoteBusy ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>Đang tạo mã QR...</span>
                            </>
                          ) : (
                            <>
                              <QrCode className="h-4 w-4" />
                              <span>Quét mã QR thanh toán</span>
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  );
                })()}
                {quoteError && (
                  <p className="mt-2 text-xs font-semibold text-red-300">
                    {quoteError}
                  </p>
                )}

                <p className="mt-2 text-[11px] text-[var(--brand-mu)]/80">
                  Gửi lúc {formatDateTimeVi(req.created_at)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
