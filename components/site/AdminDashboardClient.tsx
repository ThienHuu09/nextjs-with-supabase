"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  Package,
  RefreshCw,
  Send,
  ShieldCheck,
  Trash2,
  Zap,
} from "lucide-react";
import {
  cancelOrderAction,
  confirmOrderPaidAction,
  deleteRequestAction,
  deliverOrderAction,
  expireStaleOrdersAction,
  updateRequestStatusAction,
} from "@/app/actions";
import { Input } from "@/components/ui/input";
import { formatVnd } from "@/lib/format";
import type { CustomerRequest, OrderWithItems } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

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

function isOlderThan24h(iso: string): boolean {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts > TWENTY_FOUR_HOURS_MS;
}

export function AdminDashboardClient({
  adminEmail,
  orders: initialOrders,
  requests: initialRequests,
}: {
  adminEmail: string;
  orders: OrderWithItems[];
  requests: CustomerRequest[];
}) {
  const router = useRouter();
  const [orders, setOrders] = useState<OrderWithItems[]>(initialOrders);
  const [requests, setRequests] = useState<CustomerRequest[]>(initialRequests);
  const [filter, setFilter] = useState<"all" | "pending" | "paid" | "closed">(
    "pending",
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyReqId, setBusyReqId] = useState<string | null>(null);
  const [deliveryInputs, setDeliveryInputs] = useState<Record<string, string>>(
    () =>
      Object.fromEntries(
        initialOrders.map((o) => [o.id, o.delivery_url ?? ""]),
      ),
  );
  const [cleaningStale, setCleaningStale] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isRefreshing, startRefresh] = useTransition();

  const pendingOrders = orders.filter((o) => o.payment_status === "pending");
  const stalePendingCount = pendingOrders.filter((o) =>
    isOlderThan24h(o.created_at),
  ).length;
  const paidCount = orders.filter((o) => o.payment_status === "paid").length;
  const closedCount = orders.filter(
    (o) => o.payment_status === "cancelled" || o.payment_status === "expired",
  ).length;
  const totalRevenue = orders
    .filter((o) => o.payment_status === "paid")
    .reduce((sum, o) => sum + o.total_vnd, 0);

  const visibleOrders = orders.filter((o) => {
    if (filter === "all") return true;
    if (filter === "closed") {
      return o.payment_status === "cancelled" || o.payment_status === "expired";
    }
    return o.payment_status === filter;
  });

  const handleConfirmPaid = async (orderId: string) => {
    setBusyId(orderId);
    setFeedback(null);
    const res = await confirmOrderPaidAction(orderId);
    setBusyId(null);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }

    setFeedback({ type: "success", text: res.message });
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              payment_status: "paid",
              fulfillment_status: "in_progress",
              paid_at: new Date().toISOString(),
            }
          : o,
      ),
    );
    startRefresh(() => router.refresh());
  };

  const handleDeliverOrder = async (orderId: string) => {
    const url = (deliveryInputs[orderId] ?? "").trim();
    setBusyId(orderId);
    setFeedback(null);
    const res = await deliverOrderAction({ orderId, deliveryUrl: url });
    setBusyId(null);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }

    setFeedback({ type: "success", text: res.message });
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              fulfillment_status: "delivered",
              delivery_url: url,
              delivered_at: new Date().toISOString(),
            }
          : o,
      ),
    );
    startRefresh(() => router.refresh());
  };

  const handleCancelOrder = async (orderId: string) => {
    setBusyId(orderId);
    setFeedback(null);
    const res = await cancelOrderAction(orderId);
    setBusyId(null);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }

    setFeedback({ type: "success", text: res.message });
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId ? { ...o, payment_status: "cancelled" } : o,
      ),
    );
    startRefresh(() => router.refresh());
  };

  const handleExpireStale = async () => {
    setCleaningStale(true);
    setFeedback(null);
    const res = await expireStaleOrdersAction();
    setCleaningStale(false);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }

    setFeedback({ type: "success", text: res.message });
    setOrders((prev) =>
      prev.map((o) =>
        o.payment_status === "pending" && isOlderThan24h(o.created_at)
          ? { ...o, payment_status: "expired" }
          : o,
      ),
    );
    startRefresh(() => router.refresh());
  };

  const handleUpdateRequestStatus = async (
    reqId: string,
    status: "contacted" | "completed" | "cancelled",
  ) => {
    setBusyReqId(reqId);
    setFeedback(null);
    const res = await updateRequestStatusAction(reqId, status);
    setBusyReqId(null);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }

    setFeedback({ type: "success", text: res.message });
    setRequests((prev) =>
      prev.map((r) => (r.id === reqId ? { ...r, status } : r)),
    );
    startRefresh(() => router.refresh());
  };

  const handleDeleteRequest = async (reqId: string) => {
    setBusyReqId(reqId);
    setFeedback(null);
    const res = await deleteRequestAction(reqId);
    setBusyReqId(null);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }

    setFeedback({ type: "success", text: res.message });
    setRequests((prev) => prev.filter((r) => r.id !== reqId));
    startRefresh(() => router.refresh());
  };

  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-28 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-a4)] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Quay về trang chủ</span>
          </Link>
          <div className="mt-3 flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[var(--brand-a4)] text-[var(--brand-ink)]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
                Quản trị đơn hàng (Admin)
              </h1>
              <p className="text-xs text-[var(--brand-mu)]">
                Đăng nhập với quyền Admin:{" "}
                <strong className="text-white">{adminEmail}</strong>
              </p>
            </div>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={isRefreshing}
          onClick={() => startRefresh(() => router.refresh())}
          className="min-h-[42px] gap-2 rounded-2xl border-[var(--brand-line)] bg-white/[0.05] text-white hover:bg-white/10"
        >
          <RefreshCw
            className={cn("h-4 w-4", isRefreshing && "animate-spin")}
          />
          <span>Làm mới</span>
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <div className="glass-surface rounded-2xl p-4">
          <div className="text-xs text-[var(--brand-mu)]">Chờ duyệt tiền</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-amber-300">
            {pendingOrders.length}
          </div>
        </div>
        <div className="glass-surface rounded-2xl p-4">
          <div className="text-xs text-[var(--brand-mu)]">Đã thanh toán</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-emerald-300">
            {paidCount}
          </div>
        </div>
        <div className="glass-surface rounded-2xl p-4">
          <div className="text-xs text-[var(--brand-mu)]">Doanh thu đã thu</div>
          <div className="mt-1 font-display text-xl font-extrabold text-[var(--brand-a4)] sm:text-2xl">
            {formatVnd(totalRevenue)}
          </div>
        </div>
        <div className="glass-surface rounded-2xl p-4">
          <div className="text-xs text-[var(--brand-mu)]">Yêu cầu báo giá</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-white">
            {requests.length}
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={cn(
            "mt-6 flex items-start gap-2.5 rounded-2xl border p-4 text-sm",
            feedback.type === "success"
              ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-100"
              : "border-red-400/40 bg-red-500/15 text-red-100",
          )}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
          ) : (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-300" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Orders section */}
      <section className="mt-10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-lg font-bold text-white">
            <Package className="h-5 w-5 text-[var(--brand-a4)]" />
            <h2>Đơn hàng giỏ hàng ({orders.length})</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {stalePendingCount > 0 && (
              <Button
                type="button"
                variant="outline"
                disabled={cleaningStale}
                onClick={handleExpireStale}
                className="min-h-[38px] gap-1.5 rounded-full border-red-400/40 bg-red-500/10 px-3.5 text-xs font-bold text-red-200 hover:bg-red-500/20"
              >
                {cleaningStale ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="h-3.5 w-3.5" />
                )}
                <span>Dọn đơn quá 24h ({stalePendingCount})</span>
              </Button>
            )}

            <div className="flex flex-wrap items-center gap-1 rounded-full border border-[var(--brand-line)] bg-white/[0.04] p-1">
              {(
                [
                  { id: "pending", label: `Chờ duyệt (${pendingOrders.length})` },
                  { id: "paid", label: `Đã thanh toán (${paidCount})` },
                  { id: "closed", label: `Đã hủy/Hết hạn (${closedCount})` },
                  { id: "all", label: `Tất cả (${orders.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-bold transition-colors",
                    filter === tab.id
                      ? "bg-[var(--brand-a4)] text-[var(--brand-ink)]"
                      : "text-[var(--brand-mu)] hover:text-white",
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {visibleOrders.length === 0 ? (
          <div className="glass-surface rounded-3xl p-8 text-center text-sm text-[var(--brand-mu)]">
            Không có đơn hàng nào trong mục này.
          </div>
        ) : (
          <div className="space-y-4">
            {visibleOrders.map((order) => {
              const isPaid = order.payment_status === "paid";
              const isPending = order.payment_status === "pending";
              const isStale = isPending && isOlderThan24h(order.created_at);
              const isBusy = busyId === order.id;

              return (
                <div
                  key={order.id}
                  className="glass-surface rounded-3xl p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--brand-line)] pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-base font-extrabold text-[var(--brand-a4)]">
                          {order.payment_code}
                        </span>
                        {isPaid ? (
                          <>
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-200">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Đã thanh toán
                            </span>
                            {order.fulfillment_status === "delivered" ? (
                              <span className="inline-flex items-center gap-1 rounded-full border border-purple-400/40 bg-purple-500/15 px-2.5 py-0.5 text-xs font-bold text-purple-200">
                                🎉 Đã giao bài
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-xs font-bold text-sky-200">
                                Đang làm bài
                              </span>
                            )}
                          </>
                        ) : isPending ? (
                          <>
                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-200">
                              <Clock className="h-3.5 w-3.5" />
                              Chờ thanh toán
                            </span>
                            {isStale && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-red-400/40 bg-red-500/15 px-2.5 py-0.5 text-xs font-bold text-red-200">
                                Quá 24h chưa CK
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full border border-zinc-500/40 bg-zinc-500/15 px-2.5 py-0.5 text-xs font-bold text-zinc-300">
                            <Ban className="h-3.5 w-3.5" />
                            {order.payment_status === "expired"
                              ? "Hết hạn (chưa CK)"
                              : "Đã hủy"}
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 text-sm text-white">
                        <strong>{order.customer_name}</strong> ·{" "}
                        <span className="text-[var(--brand-a4)]">
                          {order.contact}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--brand-mu)]">
                        Đặt lúc {formatDateTimeVi(order.created_at)}
                        {order.paid_at
                          ? ` • Duyệt lúc ${formatDateTimeVi(order.paid_at)}`
                          : ""}
                      </p>
                    </div>

                    <div className="text-right">
                      <div className="font-display text-2xl font-extrabold text-white">
                        {formatVnd(order.total_vnd)}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3.5 space-y-2">
                    {order.order_items.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--brand-line)] bg-white/[0.03] px-4 py-2.5 text-sm"
                      >
                        <div>
                          <span className="font-semibold text-white">
                            {item.service_name} × {item.quantity}
                          </span>
                          {item.addon_names.length > 0 && (
                            <span className="ml-2 text-xs text-[var(--brand-mu)]">
                              (+ {item.addon_names.join(", ")})
                            </span>
                          )}
                          {item.is_rush && (
                            <span className="ml-2 inline-flex items-center gap-0.5 text-xs font-semibold text-[var(--brand-a4)]">
                              <Zap className="h-3 w-3" />
                              Gấp
                            </span>
                          )}
                        </div>
                        <span className="font-bold text-[var(--brand-a4)]">
                          {formatVnd(item.line_total_vnd)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {order.details && (
                    <p className="mt-3 rounded-xl bg-white/[0.03] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--brand-mu)]">
                      <strong className="text-white">Ghi chú:</strong>{" "}
                      {order.details}
                    </p>
                  )}

                  {isPending && (
                    <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => handleCancelOrder(order.id)}
                        className="min-h-[44px] rounded-2xl border-red-400/35 bg-red-500/10 px-4 text-sm font-bold text-red-200 hover:bg-red-500/20 disabled:opacity-60"
                      >
                        {isBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Ban className="h-4 w-4" />
                        )}
                        <span>Hủy đơn</span>
                      </Button>

                      <Button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleConfirmPaid(order.id)}
                        className="min-h-[44px] rounded-2xl bg-emerald-400 px-5 text-sm font-extrabold text-[#070A1A] hover:bg-emerald-300 disabled:opacity-60"
                      >
                        {isBusy ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Đang xử lý...</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-4 w-4" />
                            <span>Xác nhận đã nhận tiền</span>
                          </>
                        )}
                      </Button>
                    </div>
                  )}

                  {isPaid && (
                    <div className="mt-4 rounded-2xl border border-[var(--brand-line)] bg-white/[0.03] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-white">
                        <span>Trả đơn cho khách (Link Canva / Drive / HTML / Onshape)</span>
                        {order.delivery_url && (
                          <a
                            href={order.delivery_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[var(--brand-a4)] underline underline-offset-4 hover:text-white"
                          >
                            <span>Mở link đã giao</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                      <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                        <Input
                          type="url"
                          value={deliveryInputs[order.id] ?? ""}
                          onChange={(e) =>
                            setDeliveryInputs((prev) => ({
                              ...prev,
                              [order.id]: e.target.value,
                            }))
                          }
                          placeholder="https://drive.google.com/... hoặc link Canva / HTML / Onshape"
                          className="h-11 flex-1 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-sm text-white placeholder:text-[var(--brand-mu)]/60"
                        />
                        <Button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDeliverOrder(order.id)}
                          className="min-h-[44px] shrink-0 rounded-xl bg-[var(--brand-a4)] px-4 text-sm font-extrabold text-[var(--brand-ink)] hover:bg-white disabled:opacity-60"
                        >
                          {isBusy ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Send className="h-4 w-4" />
                          )}
                          <span>
                            {order.delivery_url
                              ? "Cập nhật link giao"
                              : "Giao bài cho khách"}
                          </span>
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Quote requests */}
      <section className="mt-12 space-y-4">
        <div className="flex items-center gap-2 text-lg font-bold text-white">
          <FileText className="h-5 w-5 text-[var(--brand-a4)]" />
          <h2>Yêu cầu báo giá ({requests.length})</h2>
        </div>

        {requests.length === 0 ? (
          <div className="glass-surface rounded-3xl p-7 text-center text-sm text-[var(--brand-mu)]">
            Chưa có yêu cầu báo giá nào.
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((req) => {
              const isReqBusy = busyReqId === req.id;
              const statusLabel =
                req.status === "completed"
                  ? "Hoàn thành"
                  : req.status === "contacted"
                    ? "Đã liên hệ"
                    : req.status === "cancelled"
                      ? "Đã hủy"
                      : "Mới";
              return (
                <div
                  key={req.id}
                  className="glass-surface rounded-3xl p-5 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-white">
                        {req.customer_name}
                      </span>{" "}
                      ·{" "}
                      <span className="text-[var(--brand-a4)]">
                        {req.contact}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full border border-[var(--brand-line)] bg-white/[0.06] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-a4)]">
                        {req.service_name || "Báo giá"}
                      </span>
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-xs font-bold",
                          req.status === "completed"
                            ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                            : req.status === "contacted"
                              ? "border-sky-400/40 bg-sky-500/15 text-sky-200"
                              : "border-amber-400/40 bg-amber-500/15 text-amber-200",
                        )}
                      >
                        {statusLabel}
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--brand-mu)]">
                    {req.details}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--brand-line)] pt-3">
                    <span className="text-[11px] text-[var(--brand-mu)]/80">
                      Gửi lúc {formatDateTimeVi(req.created_at)}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {req.status !== "contacted" &&
                        req.status !== "completed" && (
                          <Button
                            type="button"
                            variant="outline"
                            disabled={isReqBusy}
                            onClick={() =>
                              handleUpdateRequestStatus(req.id, "contacted")
                            }
                            className="h-9 rounded-xl border-sky-400/35 bg-sky-500/10 px-3 text-xs font-bold text-sky-200 hover:bg-sky-500/20"
                          >
                            Đã liên hệ
                          </Button>
                        )}
                      {req.status !== "completed" && (
                        <Button
                          type="button"
                          disabled={isReqBusy}
                          onClick={() =>
                            handleUpdateRequestStatus(req.id, "completed")
                          }
                          className="h-9 rounded-xl bg-emerald-400 px-3 text-xs font-extrabold text-[#070A1A] hover:bg-emerald-300"
                        >
                          Hoàn thành
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isReqBusy}
                        onClick={() => handleDeleteRequest(req.id)}
                        className="h-9 rounded-xl border-red-400/35 bg-red-500/10 px-3 text-xs font-bold text-red-200 hover:bg-red-500/20"
                      >
                        {isReqBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                        <span>Xóa</span>
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
