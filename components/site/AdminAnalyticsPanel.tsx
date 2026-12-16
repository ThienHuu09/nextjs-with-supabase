"use client";

import { useMemo, useState } from "react";
import { BarChart3, Calendar, Layers, TrendingUp, Users } from "lucide-react";
import { formatVnd } from "@/lib/format";
import type { OrderWithItems } from "@/lib/types";
import { cn } from "@/lib/utils";

function getVnMonthKey(iso: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
    }).formatToParts(new Date(iso));
    const y = parts.find((p) => p.type === "year")?.value ?? "2026";
    const m = parts.find((p) => p.type === "month")?.value ?? "01";
    return `${y}-${m}`;
  } catch {
    return iso.slice(0, 7);
  }
}

function formatMonthLabel(key: string): string {
  const [y, m] = key.split("-");
  return `T${Number(m)}/${y}`;
}

function getRecentSixMonthKeys(): string[] {
  const now = new Date();
  const keys: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    keys.push(`${y}-${m}`);
  }
  return keys;
}

export function AdminAnalyticsPanel({ orders }: { orders: OrderWithItems[] }) {
  const [selectedMonth, setSelectedMonth] = useState<string>("all");

  const paidOrders = useMemo(
    () => orders.filter((o) => o.payment_status === "paid"),
    [orders],
  );

  // Build 6-month timeline (plus any older month that has paid orders)
  const monthlyStats = useMemo(() => {
    const baseKeys = getRecentSixMonthKeys();
    const map = new Map<string, { revenue: number; orderCount: number }>();
    for (const k of baseKeys) {
      map.set(k, { revenue: 0, orderCount: 0 });
    }

    for (const order of paidOrders) {
      const key = getVnMonthKey(order.paid_at || order.created_at);
      const cur = map.get(key) ?? { revenue: 0, orderCount: 0 };
      cur.revenue += order.total_vnd;
      cur.orderCount += 1;
      map.set(key, cur);
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-6)
      .map(([key, val]) => ({
        key,
        label: formatMonthLabel(key),
        ...val,
      }));
  }, [paidOrders]);

  const maxMonthlyRevenue = useMemo(
    () => Math.max(1, ...monthlyStats.map((m) => m.revenue)),
    [monthlyStats],
  );

  const filteredPaidOrders = useMemo(() => {
    if (selectedMonth === "all") return paidOrders;
    return paidOrders.filter(
      (o) => getVnMonthKey(o.paid_at || o.created_at) === selectedMonth,
    );
  }, [paidOrders, selectedMonth]);

  const periodTotalRevenue = useMemo(
    () => filteredPaidOrders.reduce((sum, o) => sum + o.total_vnd, 0),
    [filteredPaidOrders],
  );

  // Package breakdown (weighted to match net paid total_vnd if a voucher discount was applied)
  const packageBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { name: string; quantity: number; revenue: number; orderCount: number }
    >();

    for (const order of filteredPaidOrders) {
      const items = order.order_items ?? [];
      if (items.length === 0) {
        const key = "Đơn báo giá / Khác";
        const cur = map.get(key) ?? {
          name: key,
          quantity: 0,
          revenue: 0,
          orderCount: 0,
        };
        cur.quantity += 1;
        cur.revenue += order.total_vnd;
        cur.orderCount += 1;
        map.set(key, cur);
        continue;
      }

      const rawItemsSum = items.reduce((s, it) => s + it.line_total_vnd, 0);
      const scale =
        rawItemsSum > 0 && order.total_vnd !== rawItemsSum
          ? order.total_vnd / rawItemsSum
          : 1;

      const seenInOrder = new Set<string>();
      for (const item of items) {
        const name = item.service_name || "Gói khác";
        const cur = map.get(name) ?? {
          name,
          quantity: 0,
          revenue: 0,
          orderCount: 0,
        };
        cur.quantity += item.quantity;
        cur.revenue += Math.round(item.line_total_vnd * scale);
        if (!seenInOrder.has(name)) {
          cur.orderCount += 1;
          seenInOrder.add(name);
        }
        map.set(name, cur);
      }
    }

    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [filteredPaidOrders]);

  // Assignee breakdown (Hữu / Cường / Khánh / Chưa phân công)
  const memberBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { name: string; orderCount: number; revenue: number }
    >();
    for (const order of filteredPaidOrders) {
      const name = order.assigned_to || "Chưa phân công";
      const cur = map.get(name) ?? { name, orderCount: 0, revenue: 0 };
      cur.orderCount += 1;
      cur.revenue += order.total_vnd;
      map.set(name, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [filteredPaidOrders]);

  return (
    <section className="glass-surface mt-8 rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-2xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
            <BarChart3 className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-extrabold text-white sm:text-xl">
              Thống kê Doanh thu &amp; Các gói theo tháng
            </h2>
            <p className="text-xs text-[var(--brand-mu)]">
              Tính trên các đơn đã thanh toán thật — bấm vào từng cột tháng để
              lọc chi tiết
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-[var(--brand-a4)]" />
          <select
            aria-label="Lọc theo tháng"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="h-9 rounded-xl border border-[var(--brand-line)] bg-[#110F33] px-3 text-xs font-semibold text-white focus:outline-none focus:ring-2 focus:ring-[var(--brand-a4)]"
          >
            <option value="all">Tất cả các tháng</option>
            {[...monthlyStats].reverse().map((m) => (
              <option key={m.key} value={m.key}>
                {m.label} ({m.orderCount} đơn)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 6-Month Revenue Bar Chart */}
      <div className="mt-5 rounded-2xl border border-[var(--brand-line)] bg-black/20 p-4">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-a4)]">
            <TrendingUp className="h-4 w-4" />
            <span>Doanh thu đầu vào 6 tháng gần nhất</span>
          </div>
          <div className="text-xs text-[var(--brand-mu)]">
            Kỳ đang chọn:{" "}
            <strong className="font-display text-base font-extrabold text-emerald-300">
              {formatVnd(periodTotalRevenue)}
            </strong>{" "}
            ({filteredPaidOrders.length} đơn)
          </div>
        </div>

        <div className="grid h-44 grid-cols-6 items-end gap-2 pt-6 sm:gap-4">
          {monthlyStats.map((m) => {
            const pct = Math.max(
              m.revenue > 0 ? 12 : 4,
              Math.round((m.revenue / maxMonthlyRevenue) * 100),
            );
            const isSelected = selectedMonth === m.key;
            return (
              <button
                key={m.key}
                type="button"
                onClick={() =>
                  setSelectedMonth((prev) => (prev === m.key ? "all" : m.key))
                }
                className="group flex h-full flex-col items-center justify-end gap-1.5 focus:outline-none"
              >
                <span className="text-[10px] font-bold text-[var(--brand-tx)] sm:text-xs">
                  {m.revenue > 0
                    ? m.revenue >= 1_000_000
                      ? `${(m.revenue / 1_000_000).toFixed(1)}M`
                      : `${Math.round(m.revenue / 1000)}K`
                    : "0đ"}
                </span>
                <div className="flex w-full flex-1 items-end">
                  <div
                    style={{ height: `${pct}%` }}
                    className={cn(
                      "w-full rounded-t-xl transition-all duration-300",
                      isSelected
                        ? "bg-gradient-to-t from-emerald-500 to-emerald-300 shadow-[0_0_20px_-4px_rgba(52,211,153,0.75)]"
                        : m.revenue > 0
                          ? "bg-gradient-to-t from-[var(--brand-a1)] to-[var(--brand-a4)] opacity-85 group-hover:opacity-100"
                          : "bg-white/10",
                    )}
                  />
                </div>
                <span
                  className={cn(
                    "text-[11px] font-semibold",
                    isSelected ? "text-emerald-300" : "text-[var(--brand-mu)]",
                  )}
                >
                  {m.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Breakdown by Package + by Member */}
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {/* Package breakdown */}
        <div className="rounded-2xl border border-[var(--brand-line)] bg-white/[0.03] p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--brand-a4)]">
            <Layers className="h-4 w-4" />
            <span>Doanh thu theo từng gói</span>
          </div>

          {packageBreakdown.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--brand-mu)]">
              Chưa có đơn đã thanh toán trong kỳ này.
            </p>
          ) : (
            <div className="space-y-3">
              {packageBreakdown.map((pkg) => {
                const share =
                  periodTotalRevenue > 0
                    ? Math.round((pkg.revenue / periodTotalRevenue) * 100)
                    : 0;
                return (
                  <div key={pkg.name} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-semibold text-white">
                        {pkg.name}{" "}
                        <span className="font-normal text-[var(--brand-mu)]">
                          (×{pkg.quantity})
                        </span>
                      </span>
                      <span className="shrink-0 font-bold text-[var(--brand-a4)]">
                        {formatVnd(pkg.revenue)}{" "}
                        <span className="text-[11px] font-normal text-[var(--brand-mu)]">
                          ({share}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        style={{ width: `${Math.max(share, 3)}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-[var(--brand-a1)] to-[var(--brand-a4)]"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Member breakdown */}
        <div className="rounded-2xl border border-[var(--brand-line)] bg-white/[0.03] p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--brand-a4)]">
            <Users className="h-4 w-4" />
            <span>Theo thành viên phụ trách</span>
          </div>

          {memberBreakdown.length === 0 ? (
            <p className="py-6 text-center text-xs text-[var(--brand-mu)]">
              Chưa có dữ liệu phân công trong kỳ này.
            </p>
          ) : (
            <div className="space-y-2.5">
              {memberBreakdown.map((m) => (
                <div
                  key={m.name}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <div className="font-bold text-white">{m.name}</div>
                    <div className="text-[11px] text-[var(--brand-mu)]">
                      {m.orderCount} đơn đã thanh toán
                    </div>
                  </div>
                  <div className="font-display text-sm font-extrabold text-emerald-300">
                    {formatVnd(m.revenue)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
