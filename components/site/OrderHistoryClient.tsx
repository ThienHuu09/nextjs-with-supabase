"use client";

import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileText,
  Package,
  QrCode,
  Zap,
} from "lucide-react";
import { formatVnd } from "@/lib/format";
import { buildSepayQrUrl, getSepayConfig } from "@/lib/sepay";
import type { CustomerRequest, OrderWithItems } from "@/lib/types";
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
  const { setActivePayment, openCart } = useCart();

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

      {/* Section 1: Cart Orders (SePay) */}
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
                        {isPaid ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-200">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Đã thanh toán
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-200">
                            <Clock className="h-3.5 w-3.5" />
                            Chờ thanh toán
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-[var(--brand-mu)]">
                        Đặt lúc {formatDateTimeVi(order.created_at)}
                        {order.paid_at
                          ? ` • Xác nhận lúc ${formatDateTimeVi(order.paid_at)}`
                          : ""}
                      </p>
                    </div>
                    <div className="font-display text-2xl font-extrabold text-white">
                      {formatVnd(order.total_vnd)}
                    </div>
                  </div>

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

                  {!isPaid && (
                    <div className="mt-4 flex justify-end">
                      <Button
                        type="button"
                        onClick={() => handleOpenQr(order)}
                        className="min-h-[44px] rounded-2xl bg-[var(--brand-a4)] px-5 text-sm font-bold text-[var(--brand-ink)] hover:bg-white"
                      >
                        <QrCode className="h-4 w-4" />
                        <span>Mở mã QR SePay</span>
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
                    {req.status}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[var(--brand-mu)]">
                  {req.details}
                </p>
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
