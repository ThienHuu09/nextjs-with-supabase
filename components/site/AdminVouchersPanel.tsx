"use client";

import { useEffect, useState, useTransition } from "react";
import {
  Check,
  Copy,
  Loader2,
  Percent,
  Plus,
  Power,
  Sparkles,
  TicketPercent,
  Trash2,
} from "lucide-react";
import {
  createVoucherAction,
  deleteVoucherAction,
  toggleVoucherAction,
} from "@/app/actions";
import type { Voucher } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function generateRandomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "SLIDE";
  for (let i = 0; i < 4; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function AdminVouchersPanel({
  initialVouchers,
}: {
  initialVouchers: Voucher[];
}) {
  const [vouchers, setVouchers] = useState<Voucher[]>(initialVouchers);
  const [code, setCode] = useState("");
  const [discountPercent, setDiscountPercent] = useState("15");
  const [maxUses, setMaxUses] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [description, setDescription] = useState("");
  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [isCreating, startCreate] = useTransition();

  useEffect(() => {
    setVouchers(initialVouchers);
  }, [initialVouchers]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const pct = Number(discountPercent);
    const maxUsesNum =
      maxUses.trim().length > 0 ? Number(maxUses.trim()) : null;

    startCreate(async () => {
      const res = await createVoucherAction({
        code,
        discountPercent: pct,
        description,
        maxUses: maxUsesNum,
        expiresAt,
      });

      if (!res.ok || !res.voucher) {
        setStatusMsg({ type: "error", text: res.message });
        return;
      }

      setVouchers((prev) => [res.voucher!, ...prev]);
      setCode("");
      setDiscountPercent("15");
      setMaxUses("");
      setExpiresAt("");
      setDescription("");
      setStatusMsg({ type: "success", text: res.message });
    });
  };

  const handleToggle = async (v: Voucher) => {
    setBusyId(v.id);
    setStatusMsg(null);
    const nextState = !v.is_active;
    const res = await toggleVoucherAction(v.id, nextState);
    setBusyId(null);

    if (!res.ok) {
      setStatusMsg({ type: "error", text: res.message });
      return;
    }

    setVouchers((prev) =>
      prev.map((item) =>
        item.id === v.id ? { ...item, is_active: nextState } : item,
      ),
    );
    setStatusMsg({ type: "success", text: res.message });
  };

  const handleDelete = async (v: Voucher) => {
    setBusyId(v.id);
    setStatusMsg(null);
    const res = await deleteVoucherAction(v.id);
    setBusyId(null);

    if (!res.ok) {
      setStatusMsg({ type: "error", text: res.message });
      return;
    }

    setVouchers((prev) => prev.filter((item) => item.id !== v.id));
    setStatusMsg({ type: "success", text: res.message });
  };

  const handleCopy = async (v: Voucher) => {
    try {
      await navigator.clipboard.writeText(v.code);
      setCopiedId(v.id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <section className="glass-surface mt-8 rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-2xl border border-[var(--brand-a3)]/40 bg-[var(--brand-a1)]/20 text-[var(--brand-a4)]">
            <TicketPercent className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-extrabold text-white sm:text-xl">
              Quản lý Voucher giảm giá
            </h2>
            <p className="text-xs text-[var(--brand-mu)]">
              Chỉ Quản trị viên có quyền tạo, bật/tắt hoặc xóa mã giảm giá theo %
            </p>
          </div>
        </div>
        <span className="rounded-full border border-[var(--brand-line)] bg-white/[0.05] px-3 py-1 text-xs font-bold text-[var(--brand-a4)]">
          {vouchers.filter((v) => v.is_active).length} đang hoạt động /{" "}
          {vouchers.length} mã
        </span>
      </div>

      {/* Create Voucher Form */}
      <form
        onSubmit={handleCreate}
        className="mt-5 grid gap-3 rounded-2xl border border-[var(--brand-line)] bg-black/20 p-4 sm:grid-cols-2 lg:grid-cols-12"
      >
        <div className="space-y-1 lg:col-span-3">
          <Label htmlFor="voucher_code" className="text-xs font-semibold text-white">
            Mã voucher *
          </Label>
          <div className="flex gap-1.5">
            <Input
              id="voucher_code"
              required
              maxLength={32}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="VD: NOEL20"
              className="h-10 rounded-xl border-[var(--brand-line)] bg-white/[0.06] font-mono text-xs font-bold uppercase text-white placeholder:font-sans placeholder:font-normal placeholder:text-[var(--brand-mu)]/60"
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => setCode(generateRandomCode())}
              title="Tạo mã ngẫu nhiên"
              className="h-10 shrink-0 rounded-xl border-[var(--brand-line)] bg-white/[0.05] px-2.5 text-[var(--brand-a4)] hover:bg-white/10"
            >
              <Sparkles className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="space-y-1 lg:col-span-2">
          <Label htmlFor="voucher_pct" className="text-xs font-semibold text-white">
            Giảm (%) *
          </Label>
          <div className="relative">
            <Input
              id="voucher_pct"
              type="number"
              required
              min={1}
              max={100}
              value={discountPercent}
              onChange={(e) => setDiscountPercent(e.target.value)}
              className="h-10 rounded-xl border-[var(--brand-line)] bg-white/[0.06] pr-8 text-sm font-bold text-white"
            />
            <Percent className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--brand-mu)]" />
          </div>
        </div>

        <div className="space-y-1 lg:col-span-2">
          <Label htmlFor="voucher_max_uses" className="text-xs font-semibold text-white">
            Giới hạn lượt
          </Label>
          <Input
            id="voucher_max_uses"
            type="number"
            min={1}
            max={100000}
            value={maxUses}
            onChange={(e) => setMaxUses(e.target.value)}
            placeholder="Không giới hạn"
            className="h-10 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-xs text-white placeholder:text-[var(--brand-mu)]/60"
          />
        </div>

        <div className="space-y-1 lg:col-span-3">
          <Label htmlFor="voucher_expires" className="text-xs font-semibold text-white">
            Hạn dùng (tùy chọn)
          </Label>
          <Input
            id="voucher_expires"
            type="datetime-local"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className="h-10 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-xs text-white [color-scheme:dark]"
          />
        </div>

        <div className="flex items-end lg:col-span-2">
          <Button
            type="submit"
            disabled={isCreating}
            className="h-10 w-full rounded-xl bg-[var(--brand-a4)] text-xs font-extrabold text-[var(--brand-ink)] hover:bg-white"
          >
            {isCreating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            <span>Tạo mã</span>
          </Button>
        </div>

        <div className="space-y-1 sm:col-span-2 lg:col-span-12">
          <Input
            type="text"
            maxLength={200}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ghi chú voucher (tùy chọn — VD: Ưu đãi Giáng Sinh cho khách đặt sớm)"
            className="h-9 rounded-xl border-[var(--brand-line)] bg-white/[0.04] text-xs text-white placeholder:text-[var(--brand-mu)]/60"
          />
        </div>
      </form>

      {statusMsg && (
        <div
          role={statusMsg.type === "success" ? "status" : "alert"}
          className={cn(
            "mt-3 rounded-xl border px-3.5 py-2 text-xs font-medium",
            statusMsg.type === "success"
              ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-100"
              : "border-red-400/35 bg-red-500/15 text-red-100",
          )}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Existing Vouchers List */}
      <div className="mt-4 space-y-2.5">
        {vouchers.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[var(--brand-line)] p-4 text-center text-xs text-[var(--brand-mu)]">
            Chưa có voucher nào. Tạo mã giảm giá đầu tiên ở khung trên!
          </p>
        ) : (
          vouchers.map((v) => {
            const isExpired =
              Boolean(v.expires_at) &&
              new Date(v.expires_at!).getTime() < Date.now();
            const isExhausted =
              v.max_uses !== null && v.used_count >= v.max_uses;
            const busy = busyId === v.id;

            return (
              <div
                key={v.id}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 transition-colors",
                  v.is_active && !isExpired && !isExhausted
                    ? "border-[var(--brand-line)] bg-white/[0.04]"
                    : "border-white/10 bg-white/[0.02] opacity-70",
                )}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopy(v)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--brand-a3)]/45 bg-[var(--brand-a1)]/25 px-2.5 py-1 font-mono text-xs font-extrabold text-white transition-colors hover:bg-[var(--brand-a1)]/45"
                    >
                      <span>{v.code}</span>
                      {copiedId === v.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-300" />
                      ) : (
                        <Copy className="h-3 w-3 text-[var(--brand-a4)]" />
                      )}
                    </button>

                    <span className="rounded-full bg-[var(--brand-a4)] px-2.5 py-0.5 text-xs font-extrabold text-[var(--brand-ink)]">
                      -{v.discount_percent}%
                    </span>

                    <span className="text-xs text-[var(--brand-mu)]">
                      Đã dùng:{" "}
                      <strong className="text-white">
                        {v.used_count}
                        {v.max_uses !== null ? ` / ${v.max_uses}` : ""}
                      </strong>
                    </span>

                    {!v.is_active && (
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-[var(--brand-mu)]">
                        Đang tắt
                      </span>
                    )}
                    {isExpired && (
                      <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-[11px] font-semibold text-red-200">
                        Hết hạn
                      </span>
                    )}
                    {isExhausted && (
                      <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                        Hết lượt
                      </span>
                    )}
                  </div>

                  {v.description && (
                    <p className="text-xs text-[var(--brand-mu)]">
                      {v.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void handleToggle(v)}
                    className={cn(
                      "h-9 rounded-xl border px-3 text-xs font-bold",
                      v.is_active
                        ? "border-amber-400/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20"
                        : "border-emerald-400/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20",
                    )}
                  >
                    <Power className="h-3.5 w-3.5" />
                    <span>{v.is_active ? "Tắt" : "Bật"}</span>
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void handleDelete(v)}
                    aria-label={`Xóa voucher ${v.code}`}
                    className="h-9 rounded-xl border-red-400/35 bg-red-500/10 px-2.5 text-red-200 hover:bg-red-500/25"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
