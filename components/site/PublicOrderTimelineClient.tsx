"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  Mail,
  MessageCircle,
  Send,
  ShieldCheck,
  Truck,
  Zap,
} from "lucide-react";
import {
  notifyCustomerTransferredAction,
  sendOrderChatMessageAction,
} from "@/app/actions";
import { formatVnd } from "@/lib/format";
import { buildSepayQrUrl, getSepayConfig } from "@/lib/sepay";
import type { PublicOrderTimeline, SupportMessage } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

function formatVnDateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    const parts = new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(new Date(iso));
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    return `${get("day")}/${get("month")}/${get("year")} ${get("hour")}:${get("minute")}`;
  } catch {
    return iso;
  }
}

function getWarrantyText(warrantyUntil: string | null): {
  active: boolean;
  label: string;
} {
  if (!warrantyUntil) {
    return {
      active: false,
      label: "Bắt đầu tính 24 giờ sau khi hoàn thành và giao bài",
    };
  }
  const diffMs = new Date(warrantyUntil).getTime() - Date.now();
  if (Number.isNaN(diffMs) || diffMs <= 0) {
    return { active: false, label: "Đã hết thời gian bảo hành" };
  }
  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return {
    active: true,
    label: `Còn ${hours} giờ ${minutes} phút để yêu cầu chỉnh sửa 1 lần miễn phí`,
  };
}

export function PublicOrderTimelineClient({
  token,
  initialOrder,
}: {
  token: string;
  initialOrder: PublicOrderTimeline;
}) {
  const [order, setOrder] = useState<PublicOrderTimeline>(initialOrder);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [notifying, setNotifying] = useState(false);
  const [notified, setNotified] = useState(false);
  const [chatMessages, setChatMessages] = useState<SupportMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [sendingChat, setSendingChat] = useState(false);
  const [, setTick] = useState(0);

  // Poll server every 20 seconds ONLY when tab is visible
  useEffect(() => {
    let cancelled = false;

    const refresh = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch(`/api/orders/token/${encodeURIComponent(token)}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const next = (await res.json()) as PublicOrderTimeline;
        if (!cancelled && next?.payment_code) {
          setOrder(next);
        }
      } catch {
        // Retry on next cycle
      }
    };

    const interval = window.setInterval(refresh, 20000);
    const onVisChange = () => {
      if (document.visibilityState === "visible") {
        refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisChange);

    // Update warranty countdown every 60s
    const minuteTimer = window.setInterval(() => setTick((t) => t + 1), 60000);

    // Poll per-order 2-way chat every 10s while visible
    const refreshChat = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch(
          `/api/chat?token=${encodeURIComponent(token)}`,
          { cache: "no-store" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as { messages?: SupportMessage[] };
        if (!cancelled && Array.isArray(data.messages)) {
          setChatMessages(data.messages);
        }
      } catch {
        // Ignore transient network errors
      }
    };
    refreshChat();
    const chatTimer = window.setInterval(refreshChat, 4000);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.clearInterval(minuteTimer);
      window.clearInterval(chatTimer);
      document.removeEventListener("visibilitychange", onVisChange);
    };
  }, [token]);

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCopyTrackingUrl = () => {
    const url = `${window.location.origin}/don-hang/${token}`;
    copyText("tracking-link", url);
  };

  const isPending = order.payment_status === "pending";
  const isPaid = order.payment_status === "paid";
  const isStarted =
    order.fulfillment_status === "in_progress" ||
    order.fulfillment_status === "delivered";
  const isDelivered = order.fulfillment_status === "delivered";

  const cfg = getSepayConfig();
  const qrUrl = buildSepayQrUrl({
    amount: order.total_vnd,
    des: order.payment_code,
    showinfo: true,
  });

  const warranty = getWarrantyText(order.warranty_until);

  const milestones = [
    {
      id: "created",
      title: "Đã nhận đơn",
      done: true,
      active: false,
      time: formatVnDateTime(order.created_at),
      desc: "Đơn hàng của bạn đã được ghi nhận vào hệ thống.",
    },
    {
      id: "paid",
      title: "Đã thanh toán",
      done: isPaid,
      active: isPaid && !isStarted,
      time: formatVnDateTime(order.paid_at),
      desc: isPaid
        ? "Nhóm đã xác nhận thanh toán và đang xếp lịch thực hiện."
        : "Đang chờ xác nhận thanh toán.",
    },
    {
      id: "started",
      title: "Đang thực hiện",
      done: isStarted,
      active: isStarted && !isDelivered,
      time: formatVnDateTime(order.started_at),
      desc: isStarted
        ? "Nhóm đang thiết kế và hoàn thiện sản phẩm cho bạn."
        : "Chưa bắt đầu thực hiện.",
    },
    {
      id: "delivered",
      title: "Đã hoàn thành và giao",
      done: isDelivered,
      active: false,
      time: formatVnDateTime(order.delivered_at),
      desc: isDelivered
        ? order.delivery_note || "Sản phẩm đã hoàn tất và sẵn sàng bàn giao."
        : "Sẽ cập nhật ngay khi nhóm làm xong.",
    },
    {
      id: "warranty",
      title: "Bảo hành chỉnh sửa 24 giờ",
      done: isDelivered && !warranty.active,
      active: isDelivered && warranty.active,
      time: order.warranty_until
        ? `Đến ${formatVnDateTime(order.warranty_until)}`
        : "",
      desc: warranty.label,
    },
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 pb-20 pt-28 sm:px-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-a4)] hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Quay về trang chủ</span>
      </Link>

      {/* Prominent Save-Link Notice */}
      <div className="mt-5 flex flex-col gap-3 rounded-3xl border border-[var(--brand-a4)]/45 bg-[rgba(169,155,255,0.12)] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-start gap-3">
          <BookmarkCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--brand-a4)]" />
          <p className="text-xs leading-relaxed text-white sm:text-sm">
            Vui lòng <strong>lưu lại trang này</strong> để theo dõi tiến độ đơn
            hàng trực tiếp. Hệ thống cũng tự động gửi{" "}
            <strong>báo cáo tiến độ và link hoàn thành đơn qua email</strong>.
          </p>
        </div>
        <Button
          type="button"
          onClick={handleCopyTrackingUrl}
          className="min-h-[42px] shrink-0 rounded-2xl bg-[var(--brand-a4)] px-4 text-xs font-extrabold text-[var(--brand-ink)] hover:bg-white"
        >
          {copiedKey === "tracking-link" ? (
            <>
              <Check className="h-4 w-4" />
              <span>Đã sao chép link</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" />
              <span>Sao chép link theo dõi</span>
            </>
          )}
        </Button>
      </div>

      {/* Email & Spam-check Notice */}
      <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-100">
        <Mail className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
        <p>
          <strong>Lưu ý kiểm tra email:</strong> Nếu không thấy email báo tiến
          độ hoặc hoàn thành đơn từ{" "}
          <span className="font-mono text-amber-200">3dslidestudio@gmail.com</span>,
          vui lòng kiểm tra thêm mục <strong>Thư rác (Spam / Junk)</strong> hoặc{" "}
          <strong>Quảng cáo</strong> nhé!
        </p>
      </div>

      {/* Order Header Card */}
      <div className="glass-surface mt-6 rounded-3xl p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--brand-line)] pb-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--brand-mu)]">
              Theo dõi đơn hàng
            </div>
            <h1 className="mt-1 font-display text-2xl font-extrabold text-white sm:text-3xl">
              Đơn {order.payment_code}
            </h1>
            <p className="mt-1 text-sm text-[var(--brand-mu)]">
              Khách hàng: <strong className="text-white">{order.customer_name}</strong>
            </p>
          </div>
          <div className="text-right">
            <div className="font-display text-2xl font-extrabold text-[var(--brand-a4)]">
              {formatVnd(order.total_vnd)}
            </div>
            <div className="mt-1 text-[11px] text-[var(--brand-mu)]">
              Tự cập nhật mỗi 20 giây
            </div>
          </div>
        </div>

        {/* Items list */}
        <div className="mt-4 space-y-2">
          {order.items.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--brand-line)] bg-white/[0.03] px-4 py-2.5 text-sm"
            >
              <div>
                <span className="font-semibold text-white">
                  {item.service_name} × {item.quantity}
                </span>
                {item.addon_names?.length > 0 && (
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

        {/* GHN Shipping Tracking Banner */}
        {(order.ghn_order_code || order.shipping_address) && (
          <div className="mt-4 rounded-2xl border border-orange-400/40 bg-orange-500/12 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-extrabold text-orange-200">
                <Truck className="h-4 w-4 text-orange-300" />
                <span>Giao Hàng Nhanh (GHN)</span>
              </div>
              {order.ghn_order_code && (
                <a
                  href={`https://donhang.ghn.vn/?order_code=${encodeURIComponent(order.ghn_order_code)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-orange-400 px-3.5 py-1.5 text-xs font-extrabold text-[#070A1A] transition-colors hover:bg-orange-300"
                >
                  <span>Tra cứu vận đơn GHN</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
            {order.ghn_order_code ? (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-orange-100">
                <span>Mã vận đơn:</span>
                <button
                  type="button"
                  onClick={() => copyText("ghn-code", order.ghn_order_code!)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-orange-300/35 bg-black/25 px-2.5 py-1 font-mono text-sm font-extrabold text-white hover:bg-black/40"
                >
                  <span>{order.ghn_order_code}</span>
                  {copiedKey === "ghn-code" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-300" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-orange-300" />
                  )}
                </button>
              </div>
            ) : (
              <p className="mt-1.5 text-orange-100/85">
                Đơn có yêu cầu giao hàng tận nơi — mã vận đơn GHN sẽ hiển thị tại
                đây ngay khi nhóm gửi hàng.
              </p>
            )}
            {order.shipping_address && (
              <p className="mt-1.5 text-orange-100/80">
                Địa chỉ nhận hàng:{" "}
                <strong className="text-white">{order.shipping_address}</strong>
              </p>
            )}
          </div>
        )}

        {/* PENDING PAYMENT VIEW: QR Code (no timeline yet) */}
        {isPending ? (
          <div className="mt-6 space-y-5 border-t border-[var(--brand-line)] pt-6">
            <div className="flex items-center justify-center gap-2 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-4 py-3 text-xs font-semibold text-amber-100">
              <Clock className="h-4 w-4 shrink-0 text-amber-300" />
              <span>
                Đang chờ thanh toán — trang sẽ tự động chuyển sang tiến độ đơn
                ngay khi nhóm xác nhận.
              </span>
            </div>

            <div className="mx-auto w-fit overflow-hidden rounded-3xl border border-white/15 bg-white p-3 shadow-xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrUrl}
                alt={`Mã QR thanh toán đơn ${order.payment_code}`}
                className="h-auto w-[250px] max-w-full rounded-2xl"
              />
            </div>

            <div className="space-y-2 rounded-2xl border border-[var(--brand-line)] bg-white/[0.04] p-4 text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--brand-mu)]">Ngân hàng</span>
                <span className="font-bold text-white">{cfg.bank}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--brand-mu)]">Chủ tài khoản</span>
                <span className="font-bold text-white">{cfg.holder}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--brand-mu)]">Số tài khoản</span>
                <button
                  type="button"
                  onClick={() => copyText("acc", cfg.acc)}
                  className="inline-flex items-center gap-1 font-mono font-bold text-[var(--brand-a4)] hover:text-white"
                >
                  <span>{cfg.acc}</span>
                  {copiedKey === "acc" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-300" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--brand-mu)]">Nội dung CK</span>
                <button
                  type="button"
                  onClick={() => copyText("code", order.payment_code)}
                  className="inline-flex items-center gap-1 font-mono font-extrabold text-[var(--brand-a4)] hover:text-white"
                >
                  <span>{order.payment_code}</span>
                  {copiedKey === "code" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-300" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            {notified ? (
              <div className="flex items-start gap-2 rounded-2xl border border-sky-400/40 bg-sky-500/15 p-3.5 text-xs text-sky-100">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
                <span>
                  Đã báo nhóm kiểm tra! Trang này sẽ tự chuyển sang timeline
                  tiến độ ngay khi nhóm xác nhận thanh toán.
                </span>
              </div>
            ) : (
              <Button
                type="button"
                disabled={notifying}
                onClick={async () => {
                  setNotifying(true);
                  await notifyCustomerTransferredAction({
                    paymentCode: order.payment_code,
                    totalVnd: order.total_vnd,
                    customerName: order.customer_name,
                  });
                  setNotifying(false);
                  setNotified(true);
                }}
                className="min-h-[48px] w-full rounded-2xl bg-emerald-400 text-sm font-extrabold text-[#070A1A] hover:bg-emerald-300"
              >
                {notifying ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Đang báo nhóm...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Tôi đã chuyển khoản xong</span>
                  </>
                )}
              </Button>
            )}
          </div>
        ) : isPaid ? (
          /* PAID / IN_PROGRESS / DELIVERED: 5-MILESTONE VERTICAL TIMELINE */
          <div className="mt-6 border-t border-[var(--brand-line)] pt-6">
            <h2 className="font-display text-lg font-extrabold text-white">
              Tiến độ thực hiện
            </h2>

            <ol className="mt-5 space-y-5">
              {milestones.map((m, idx) => {
                const isLast = idx === milestones.length - 1;
                return (
                  <li key={m.id} className="relative flex gap-4">
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute left-[15px] top-8 h-[calc(100%-8px)] w-0.5",
                          m.done ? "bg-[var(--brand-a4)]/60" : "bg-white/10",
                        )}
                      />
                    )}

                    <span
                      className={cn(
                        "relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full border text-xs font-bold",
                        m.active
                          ? "border-[var(--brand-a4)] bg-[var(--brand-a4)] text-[var(--brand-ink)] motion-safe:animate-pulse"
                          : m.done
                            ? "border-emerald-400 bg-emerald-400/20 text-emerald-300"
                            : "border-white/15 bg-white/[0.04] text-[var(--brand-mu)]",
                      )}
                    >
                      {m.done && !m.active ? (
                        <Check className="h-4 w-4" />
                      ) : m.id === "warranty" ? (
                        <ShieldCheck className="h-4 w-4" />
                      ) : (
                        idx + 1
                      )}
                    </span>

                    <div className="flex-1 pb-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3
                          className={cn(
                            "text-sm font-bold sm:text-base",
                            m.done || m.active
                              ? "text-white"
                              : "text-[var(--brand-mu)]",
                          )}
                        >
                          {m.title}
                        </h3>
                        {m.time && (
                          <span className="text-xs font-medium text-[var(--brand-a4)]">
                            {m.time}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--brand-mu)] sm:text-sm">
                        {m.desc}
                      </p>

                      {m.id === "delivered" &&
                        isDelivered &&
                        order.delivery_url && (
                          <a
                            href={order.delivery_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-[var(--brand-a4)] px-5 text-sm font-extrabold text-[var(--brand-ink)] hover:bg-white"
                          >
                            <span>Mở link nhận file</span>
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        ) : (
          <div className="mt-6 rounded-2xl border border-zinc-500/35 bg-zinc-500/10 p-5 text-center text-sm text-zinc-300">
            Đơn hàng này đã bị hủy hoặc hết hạn thanh toán.
          </div>
        )}
      </div>

      {/* Per-Order Private 2-Way Chat */}
      <div className="glass-surface mt-6 rounded-3xl p-5 sm:p-6">
        <div className="flex items-center gap-2 border-b border-[var(--brand-line)] pb-3">
          <MessageCircle className="h-5 w-5 text-[var(--brand-a4)]" />
          <div>
            <h2 className="font-display text-base font-extrabold text-white">
              Hỏi đáp trực tiếp cho đơn {order.payment_code}
            </h2>
            <p className="text-xs text-[var(--brand-mu)]">
              Có câu hỏi ngoài lề hoặc cần dặn dò thêm? Nhắn tại đây, Admin sẽ
              trả lời trực tiếp.
            </p>
          </div>
        </div>

        <div className="mt-4 max-h-64 space-y-2.5 overflow-y-auto pr-1 text-xs sm:text-sm">
          {chatMessages.length === 0 ? (
            <p className="py-4 text-center text-xs text-[var(--brand-mu)]">
              Chưa có tin nhắn nào cho đơn này.
            </p>
          ) : (
            chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex",
                  msg.sender === "customer" ? "justify-end" : "justify-start",
                )}
              >
                <div
                  className={cn(
                    "max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed",
                    msg.sender === "customer"
                      ? "rounded-br-sm bg-[var(--brand-a1)] text-white"
                      : "rounded-bl-sm border border-emerald-400/35 bg-emerald-500/15 text-emerald-100",
                  )}
                >
                  {msg.sender === "admin" && (
                    <div className="mb-0.5 text-[10px] font-bold text-emerald-300">
                      Admin ({msg.sender_name || "3D&Slide Studio"})
                    </div>
                  )}
                  <div>{msg.message}</div>
                  <div className="mt-1 text-[10px] opacity-65">
                    {formatVnDateTime(msg.created_at)}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const text = chatInput.trim();
            if (!text || sendingChat) return;
            setSendingChat(true);
            const res = await sendOrderChatMessageAction({
              token,
              message: text,
            });
            setSendingChat(false);
            if (res.ok) {
              setChatInput("");
              setChatMessages((prev) => [
                ...prev,
                {
                  id: `local-${Date.now()}`,
                  sender: "customer",
                  sender_name: order.customer_name,
                  message: text,
                  created_at: new Date().toISOString(),
                },
              ]);
            }
          }}
          className="mt-4 flex items-center gap-2"
        >
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Nhập câu hỏi cho Admin về đơn này..."
            className="h-11 flex-1 rounded-xl border border-[var(--brand-line)] bg-white/[0.06] px-3.5 text-sm text-white placeholder:text-[var(--brand-mu)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--brand-a4)]"
          />
          <Button
            type="submit"
            disabled={sendingChat}
            className="h-11 rounded-xl bg-[var(--brand-a4)] px-4 text-sm font-bold text-[var(--brand-ink)] hover:bg-white"
          >
            {sendingChat ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </form>
      </div>
    </div>
  );
}
